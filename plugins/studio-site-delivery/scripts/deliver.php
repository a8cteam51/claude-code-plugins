<?php
/**
 * deliver.php — delivers a pack to the WordPress site it runs on.
 *
 * deliver.sh puts this file, lib.php, a job.json and the pack (as pack/) in one folder on
 * the target, inside the site directory for a Studio site and in a temporary folder on the
 * server for SSH, and runs it with `wp eval-file <folder>/deliver.php`. The same file runs
 * for both. job.json holds { "home_url": "<url>", "write": true|false }.
 *
 * Without "write": true it changes nothing and prints what it would do. The last line is
 *   DELIVERY_DRY_RUN pack=<id> ...   a dry run that found nothing to stop it
 *   DELIVERY_OK pack=<id> ...        a delivery that was written and read back
 *   DELIVERY_FAIL reason=<why> ...   anything else
 */

namespace StudioSiteDelivery;

require __DIR__ . '/lib.php';

const TYPE_ORDER = array( 'wp_block', 'page', 'wp_navigation' );

function deliver( $dir ) {
	global $wpdb;

	$job = read_json( $dir . '/job.json' );
	if ( ! $job || ! isset( $job['home_url'], $job['write'] ) ) {
		throw new Stop( 'no-job' );
	}
	$write    = true === $job['write'];
	$pack_dir = $dir . '/pack';

	// The site this runs on has to be the one the user named.
	$home = untrailingslashit( home_url() );
	if ( untrailingslashit( (string) $job['home_url'] ) !== $home ) {
		throw new Stop( 'home-url-mismatch', 'expected=' . $job['home_url'] . ' target=' . $home );
	}

	list( $pack, $posts, $media, $settings, $plugins ) = read_pack( $pack_dir );
	$pack_id = $pack['pack_id'];

	foreach ( $pack['post_types'] as $type ) {
		if ( ! post_type_exists( $type ) ) {
			throw new Stop( 'unknown-post-type', 'type=' . $type . ' is not registered on the target. Deploy or activate the code that registers it first.' );
		}
	}

	$admin = first_administrator();
	if ( ! $admin ) {
		throw new Stop( 'no-administrator', 'the target has no administrator to make the posts as' );
	}
	wp_set_current_user( $admin );

	// A warning is printed when it arises, so a run that stops still shows the ones before it.
	$warnings = 0;
	$warn     = function ( $text ) use ( &$warnings ) {
		++$warnings;
		echo 'WARN ' . $text . "\n";
	};
	foreach ( $pack['unresolved'] as $item ) {
		$warn( 'unresolved ' . $item['kind'] . ' in ' . show( $item['post'] ) . ' ' . show( $item['value'] ) . ' (found when packing; left as it is)' );
	}

	// What the target holds of the pack's post types.
	$inventory = inventory( $pack['post_types'], $pack_id );
	if ( $inventory['blocking'] ) {
		foreach ( $inventory['blocking'] as $line ) {
			echo 'BLOCKING ' . $line . "\n";
		}
		throw new Stop( 'target-not-empty', count( $inventory['blocking'] ) . ' post(s) above are not WordPress defaults and were not made by this pack. Nothing was changed.' );
	}
	foreach ( $inventory['defaults'] as $line ) {
		echo 'IGNORED default ' . $line . "\n";
	}
	$ours       = $inventory['ours'];
	$ours_media = pack_attachments( $pack_id );

	// Problems that stop a delivery but not the plan: a dry run shows the whole plan, the
	// plugin report, and every problem together. Each check prints its own lines.
	$problems = check_theme( $pack, $posts, $warn );

	// Parents before children; patterns before the pages that use them.
	uasort(
		$posts,
		function ( $a, $b ) {
			$depth = substr_count( $a['path'], '/' ) - substr_count( $b['path'], '/' );
			if ( $depth ) {
				return $depth;
			}
			$rank_a = array_search( $a['type'], TYPE_ORDER, true );
			$rank_b = array_search( $b['type'], TYPE_ORDER, true );
			$rank_a = false === $rank_a ? 9 : $rank_a;
			$rank_b = false === $rank_b ? 9 : $rank_b;
			return $rank_a !== $rank_b ? $rank_a - $rank_b : $a['source_id'] - $b['source_id'];
		}
	);

	// Each post's source id, by its type and path: how a parent and a front page are found.
	$by_path = array();
	foreach ( $posts as $sid => $item ) {
		if ( '' !== $item['path'] && ! isset( $by_path[ $item['type'] ][ $item['path'] ] ) ) {
			$by_path[ $item['type'] ][ $item['path'] ] = $sid;
		}
	}

	$create = array();
	$finish = array();
	$keep   = array();
	foreach ( $posts as $sid => $item ) {
		if ( ! isset( $ours[ $sid ] ) ) {
			$create[ $sid ] = true;
		} elseif ( '' === (string) get_post_meta( $ours[ $sid ]->ID, META_DONE, true ) ) {
			$finish[ $sid ] = true;
		} else {
			$keep[ $sid ] = true;
		}
	}

	$import = array();
	foreach ( $media as $sid => $item ) {
		if ( ! isset( $ours_media[ $sid ] ) || ! $ours_media[ $sid ]['done'] ) {
			$import[ $sid ] = true;
		}
	}

	$problems += check_slugs( $posts, $create, $ours, $by_path );
	$problems += check_media_types( $media, $import, $pack_dir );

	// A post delivered earlier that names a post or a file this run makes again, or whose
	// parent this run makes again (WordPress moved it up when the parent was deleted), has to
	// be written again, unless someone has edited its content on the target since.
	$relink = array();
	$edited = array();
	foreach ( array_keys( $keep ) as $sid ) {
		$target  = $ours[ $sid ];
		$item    = $posts[ $sid ];
		$stored  = (string) get_post_field( 'post_content', $target->ID, 'raw' );
		$written = (string) get_post_meta( $target->ID, META_DONE, true );
		$found   = collect_ids( $item['markup'] );
		$renewed = array_intersect_key( $import, array_flip( $found['attachments'] ) ) || array_intersect_key( $create, $found['posts'] ) || urls_renewed( $item['markup'], $media, $import )
			|| ( '' !== $item['parent_path'] && isset( $create[ $by_path[ $item['type'] ][ $item['parent_path'] ] ] ) );
		if ( hash( 'sha256', $stored ) !== $written ) {
			$warn( 'edited-on-target ' . $target->post_type . ' ' . show( $posts[ $sid ]['path'] ) . ' id=' . $target->ID . ' was changed on the target after it was delivered; it is left as it is' . ( $renewed ? ', and what it names may be out of date' : '' ) );
			$edited[ $sid ] = true;
			continue;
		}
		if ( $renewed ) {
			$relink[ $sid ] = true;
		}
	}

	// parse_blocks() and serialize_blocks() give back most markup byte for byte, not all. Their
	// one known loss: an empty object in the attributes comes back as an empty array.
	foreach ( $posts as $sid => $item ) {
		if ( ! isset( $create[ $sid ] ) && ! isset( $finish[ $sid ] ) && ! isset( $relink[ $sid ] ) ) {
			continue;
		}
		$again = serialize_blocks( parse_blocks( $item['markup'] ) );
		if ( $again === $item['markup'] ) {
			continue;
		}
		$lost = substr_count( $item['markup'], ':{}' ) - substr_count( $again, ':{}' );
		$warn(
			'reserialized ' . $item['type'] . ' ' . show( $item['path'] ) . ': ' . ( $lost > 0
				? 'WordPress writes ' . $lost . ' empty attribute object(s) {} of this markup back as [], which the block editor may read as invalid'
				: 'WordPress writes the block attributes back in its own encoding (it escapes & < and > in them), with the same values' )
		);
	}

	$intended_settings = settings_plan( $settings, $by_path, $ours, $ours_media );
	$missing_plugins   = compare_plugins( $plugins );

	// The plan, the same in a dry run and a delivery.
	foreach ( $posts as $sid => $item ) {
		$label = $item['type'] . ' ' . show( '' !== $item['path'] ? $item['path'] : '#' . $sid );
		if ( isset( $create[ $sid ] ) ) {
			echo 'PLAN create ' . $label . ' status=' . $item['status'] . ( '' !== $item['template'] ? ' template=' . $item['template'] : '' ) . ' title=' . show( $item['title'] ) . "\n";
		} elseif ( isset( $finish[ $sid ] ) ) {
			echo 'PLAN finish ' . $label . ' id=' . $ours[ $sid ]->ID . " (made by an earlier run that stopped)\n";
		} elseif ( isset( $relink[ $sid ] ) ) {
			echo 'PLAN relink ' . $label . ' id=' . $ours[ $sid ]->ID . " (it names, or sits under, a post or file this run makes again)\n";
		} else {
			echo 'KEEP ' . $label . ' id=' . $ours[ $sid ]->ID . "\n";
		}
	}
	foreach ( $media as $sid => $item ) {
		if ( isset( $import[ $sid ] ) ) {
			echo 'PLAN import media ' . show( $item['attached_file'] ) . ' ' . $item['mime'] . ' bytes=' . $item['bytes'] . "\n";
		} else {
			echo 'KEEP media ' . show( $item['attached_file'] ) . ' id=' . $ours_media[ $sid ]['id'] . "\n";
		}
	}
	$settings_to_change = 0;
	foreach ( $intended_settings as $option => $value ) {
		$now = (string) get_option( $option );
		if ( null === $value['id'] || (string) $value['id'] !== $now ) {
			++$settings_to_change;
			echo 'PLAN setting ' . $option . ' ' . show( $value['show'] ) . ' (now ' . show( $now ) . ")\n";
		}
	}
	foreach ( $missing_plugins as $line ) {
		echo 'PLUGIN ' . $line . "\n";
	}

	if ( $problems ) {
		throw new Stop( implode( ',', array_keys( $problems ) ), implode( ' ', $problems ) . ' Nothing was changed.' );
	}

	if ( ! $write ) {
		echo 'DELIVERY_DRY_RUN pack=' . $pack_id . ' posts_create=' . count( $create ) . ' posts_finish=' . count( $finish ) . ' posts_relink=' . count( $relink ) . ' posts_keep=' . ( count( $keep ) - count( $relink ) ) . ' media_import=' . count( $import ) . ' media_keep=' . ( count( $media ) - count( $import ) ) . ' settings_change=' . $settings_to_change . ' plugins_missing=' . count( $missing_plugins ) . ' warnings=' . $warnings . "\n";
		return;
	}

	// From here on the target is written to.
	if ( ! defined( 'WP_IMPORTING' ) ) {
		define( 'WP_IMPORTING', true ); // Importers set it: no pings, no mail to subscribers.
	}
	require_once ABSPATH . 'wp-admin/includes/file.php';
	require_once ABSPATH . 'wp-admin/includes/media.php';
	require_once ABSPATH . 'wp-admin/includes/image.php';
	kses_remove_filters(); // Block markup is stored as it is.

	$map_post = array();
	foreach ( $ours as $sid => $target ) {
		$map_post[ $sid ] = (int) $target->ID;
	}
	$parent_of = function ( $item ) use ( &$map_post, $by_path ) {
		if ( '' === $item['parent_path'] ) {
			return 0;
		}
		$parent_sid = $by_path[ $item['type'] ][ $item['parent_path'] ];
		if ( ! isset( $map_post[ $parent_sid ] ) ) {
			throw new Stop( 'parent-missing', 'no target post for ' . $item['parent_path'] );
		}
		return $map_post[ $parent_sid ];
	};

	// 1. Each new post, as a draft that holds no content yet: every post has its id before
	// any content is written, so content can name any of them. Drafts keep their slugs.
	foreach ( array_keys( $create ) as $sid ) {
		$item = $posts[ $sid ];
		$id   = wp_insert_post(
			array(
				'post_type'    => $item['type'],
				'post_status'  => 'draft',
				'post_title'   => wp_slash( $item['title'] ),
				'post_name'    => $item['slug'],
				'post_parent'  => $parent_of( $item ),
				'menu_order'   => $item['menu_order'],
				'post_excerpt' => wp_slash( $item['excerpt'] ),
				'post_content' => PENDING_CONTENT,
				'post_author'  => $admin,
				'meta_input'   => array(
					META_PACK   => $pack_id,
					META_SOURCE => $sid,
				),
			),
			true
		);
		if ( is_wp_error( $id ) || ! $id ) {
			throw new Stop( 'create-failed', $item['type'] . ' ' . show( $item['path'] ) . ': ' . ( is_wp_error( $id ) ? $id->get_error_message() : 'no id' ) );
		}
		$map_post[ $sid ] = (int) $id;
	}

	// 2. The media.
	$map_media = array();
	foreach ( $media as $sid => $item ) {
		if ( isset( $import[ $sid ] ) ) {
			if ( isset( $ours_media[ $sid ] ) ) {
				wp_delete_attachment( $ours_media[ $sid ]['id'], true ); // Half made by a run that stopped: ours to remove.
			}
			$map_media[ $sid ] = import_media( $item, $pack_dir, $pack_id, $admin );
		} else {
			$map_media[ $sid ] = $ours_media[ $sid ]['id'];
		}
	}

	// 3. The content, with every id and address made the target's.
	$urls     = url_map( $media, $map_media, $pack['source'], $warn );
	$intended = array();
	$relinked = 0;
	foreach ( $posts as $sid => $item ) {
		if ( isset( $keep[ $sid ] ) && ! isset( $relink[ $sid ] ) ) {
			continue;
		}
		$id               = $map_post[ $sid ];
		$where            = $item['type'] . ' ' . show( $item['path'] );
		$content          = rewrite( $item['markup'], $map_media, $map_post, $urls, $where, $warn );
		$intended[ $sid ] = $content;
		if ( isset( $keep[ $sid ] ) ) {
			$parent = $parent_of( $item );
			if ( get_post_field( 'post_content', $id, 'raw' ) === $content && (int) get_post_field( 'post_parent', $id, 'raw' ) === $parent ) {
				continue;
			}
			$result = wp_update_post(
				array(
					'ID'            => $id,
					'post_content'  => wp_slash( $content ),
					'post_parent'   => $parent,
					'page_template' => '', // Not checked again; the template is set below as meta.
				),
				true
			);
			if ( is_wp_error( $result ) ) {
				throw new Stop( 'relink-failed', $where . ': ' . $result->get_error_message() );
			}
			update_post_meta( $id, META_DONE, hash( 'sha256', $content ) );
			++$relinked;
			continue;
		}
		$fields = array(
			'ID'            => $id,
			'post_status'   => $item['status'],
			'post_title'    => wp_slash( $item['title'] ),
			'post_name'     => $item['slug'],
			'post_parent'   => $parent_of( $item ),
			'menu_order'    => $item['menu_order'],
			'post_excerpt'  => wp_slash( $item['excerpt'] ),
			'post_content'  => wp_slash( $content ),
			'page_template' => '',
		);
		$date   = published_at( $item );
		if ( '' !== $date ) {
			// The same moment as on the source, in the target's own time zone.
			$fields['post_date_gmt'] = $date;
			$fields['post_date']     = get_date_from_gmt( $date );
			$fields['edit_date']     = true;
		}
		$result = wp_update_post( $fields, true );
		if ( is_wp_error( $result ) ) {
			throw new Stop( 'write-failed', $where . ': ' . $result->get_error_message() );
		}
		if ( '' !== $item['template'] ) {
			update_post_meta( $id, '_wp_page_template', $item['template'] );
		} else {
			delete_post_meta( $id, '_wp_page_template' );
		}
		foreach ( $item['meta'] as $key => $value ) {
			update_post_meta( $id, $key, wp_slash( $value ) );
		}
		update_post_meta( $id, META_DONE, hash( 'sha256', $content ) );
	}

	// 4. The settings.
	$settings_changed = 0;
	$settings_values  = array();
	foreach ( $intended_settings as $option => $value ) {
		if ( 'post' === $value['kind'] ) {
			$new = (string) $map_post[ $value['source'] ];
		} elseif ( 'media' === $value['kind'] ) {
			$new = (string) $map_media[ $value['source'] ];
		} else {
			$new = (string) $value['id'];
		}
		$settings_values[ $option ] = $new;
		if ( (string) get_option( $option ) !== $new ) {
			update_option( $option, $new );
			++$settings_changed;
		}
	}

	// 5. Everything read back.
	$checked = read_back( $posts, $media, $map_post, $map_media, $intended, $create + $finish, $relink, $edited, $settings_values, $pack, $urls, $warn );

	echo 'DELIVERY_OK pack=' . $pack_id . ' posts_created=' . count( $create ) . ' posts_finished=' . count( $finish ) . ' posts_relinked=' . $relinked . ' posts_kept=' . ( count( $keep ) - $relinked ) . ' media_imported=' . count( $import ) . ' media_kept=' . ( count( $media ) - count( $import ) ) . ' settings_changed=' . $settings_changed . ' refs_checked=' . $checked . ' plugins_missing=' . count( $missing_plugins ) . ' warnings=' . $warnings . "\n";
}

/** Reads and checks the pack: every content file and media file against its hash. */
function read_pack( $pack_dir ) {
	$pack = read_json( $pack_dir . '/pack.json' );
	if ( ! $pack || ! isset( $pack['format'], $pack['pack_id'], $pack['post_types'], $pack['counts'], $pack['source'] ) ) {
		throw new Stop( 'no-pack', 'pack.json is missing or not a pack' );
	}
	if ( FORMAT !== (int) $pack['format'] ) {
		throw new Stop( 'pack-format', 'the pack is format ' . $pack['format'] . ', this script reads format ' . FORMAT );
	}
	if ( ! preg_match( '/^[0-9a-f-]{36}$/', (string) $pack['pack_id'] ) ) {
		throw new Stop( 'no-pack', 'pack.json has no pack id' );
	}
	$pack['unresolved'] = isset( $pack['unresolved'] ) && is_array( $pack['unresolved'] ) ? $pack['unresolved'] : array();

	$posts = array();
	foreach ( (array) scandir( $pack_dir . '/posts' ) as $file ) {
		if ( ! preg_match( '/^[a-z0-9_-]+-[0-9]+\.json$/', $file ) ) {
			continue;
		}
		$item = read_json( $pack_dir . '/posts/' . $file );
		if ( ! $item || ! isset( $item['source_id'], $item['type'], $item['content'] ) || ! preg_match( '#^posts/[a-z0-9_-]+-[0-9]+\.html$#', $item['content'] ) ) {
			throw new Stop( 'pack-damaged', 'posts/' . $file );
		}
		$markup = file_get_contents( $pack_dir . '/' . $item['content'] );
		if ( false === $markup || hash( 'sha256', $markup ) !== $item['content_sha256'] ) {
			throw new Stop( 'pack-damaged', $item['content'] . ' does not match its hash' );
		}
		$item['markup']                       = $markup;
		$item['meta']                         = isset( $item['meta'] ) && is_array( $item['meta'] ) ? $item['meta'] : array();
		$posts[ (int) $item['source_id'] ] = $item;
	}

	$media = array();
	foreach ( (array) scandir( $pack_dir . '/media' ) as $file ) {
		if ( ! preg_match( '/^[0-9]+\.json$/', $file ) ) {
			continue;
		}
		$item = read_json( $pack_dir . '/media/' . $file );
		if ( ! $item || ! isset( $item['source_id'], $item['file'], $item['sha256'] ) || false !== strpos( $item['file'], '..' ) ) {
			throw new Stop( 'pack-damaged', 'media/' . $file );
		}
		$path = $pack_dir . '/' . $item['file'];
		if ( ! is_readable( $path ) || hash_file( 'sha256', $path ) !== $item['sha256'] ) {
			throw new Stop( 'pack-damaged', $item['file'] . ' is missing or does not match its hash' );
		}
		$media[ (int) $item['source_id'] ] = $item;
	}

	$expected_posts = 0;
	foreach ( $pack['post_types'] as $type ) {
		$expected_posts += isset( $pack['counts'][ $type ] ) ? (int) $pack['counts'][ $type ] : 0;
	}
	if ( count( $posts ) !== $expected_posts || count( $media ) !== (int) $pack['counts']['media'] ) {
		throw new Stop( 'pack-damaged', 'pack.json counts ' . $expected_posts . ' posts and ' . $pack['counts']['media'] . ' media; the pack holds ' . count( $posts ) . ' and ' . count( $media ) );
	}

	$settings = read_json( $pack_dir . '/settings.json' );
	$plugins  = read_json( $pack_dir . '/plugins.json' );
	if ( null === $settings || null === $plugins ) {
		throw new Stop( 'pack-damaged', 'settings.json or plugins.json' );
	}
	return array( $pack, $posts, $media, $settings, $plugins );
}

/**
 * Sorts the target's posts of the pack's types into this pack's own, WordPress defaults, and
 * the rest, which make the target not empty. Trashed posts and auto-drafts are not looked at.
 */
function inventory( array $types, $pack_id ) {
	global $wpdb;
	$rows   = $wpdb->get_results(
		$wpdb->prepare(
			"SELECT * FROM $wpdb->posts WHERE post_type IN (" . implode( ',', array_fill( 0, count( $types ), '%s' ) ) . ") AND post_status NOT IN ('auto-draft', 'trash', 'inherit') ORDER BY ID ASC",
			$types
		)
	);
	$marked = array();
	foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT post_id, meta_value FROM $wpdb->postmeta WHERE meta_key = %s", META_PACK ) ) as $row ) {
		$marked[ (int) $row->post_id ] = $row->meta_value;
	}
	$result = array(
		'ours'     => array(),
		'defaults' => array(),
		'blocking' => array(),
	);
	foreach ( $rows as $row ) {
		$label = $row->post_type . ' id=' . $row->ID . ' slug=' . show( $row->post_name ) . ' status=' . $row->post_status . ' title=' . show( $row->post_title );
		if ( isset( $marked[ (int) $row->ID ] ) ) {
			if ( $marked[ (int) $row->ID ] === $pack_id ) {
				$sid = (int) get_post_meta( $row->ID, META_SOURCE, true );
				if ( ! isset( $result['ours'][ $sid ] ) ) {
					$result['ours'][ $sid ] = $row;
				}
				continue;
			}
			$result['blocking'][] = $label . ' (made by another pack, ' . $marked[ (int) $row->ID ] . ')';
			continue;
		}
		$default = wordpress_default( $row );
		if ( '' !== $default ) {
			$result['defaults'][] = $row->post_type . ' id=' . $row->ID . ' ' . $default;
			continue;
		}
		$result['blocking'][] = $label;
	}
	return $result;
}

/** This pack's attachments on the target: source id => array( id, done ). */
function pack_attachments( $pack_id ) {
	global $wpdb;
	$found = array();
	$rows  = $wpdb->get_results(
		$wpdb->prepare(
			"SELECT p.ID, s.meta_value AS source FROM $wpdb->posts p JOIN $wpdb->postmeta m ON m.post_id = p.ID AND m.meta_key = %s AND m.meta_value = %s JOIN $wpdb->postmeta s ON s.post_id = p.ID AND s.meta_key = %s WHERE p.post_type = 'attachment' ORDER BY p.ID ASC",
			META_PACK,
			$pack_id,
			META_SOURCE
		)
	);
	foreach ( $rows as $row ) {
		if ( ! isset( $found[ (int) $row->source ] ) ) {
			$found[ (int) $row->source ] = array(
				'id'   => (int) $row->ID,
				'done' => '' !== (string) get_post_meta( $row->ID, META_DONE, true ),
			);
		}
	}
	return $found;
}

/**
 * Warns when the target runs another theme or lacks a block the pack uses, and returns a
 * problem when a page names a template the target's theme does not have.
 */
function check_theme( array $pack, array $posts, callable $warn ) {
	$problems = array();
	if ( get_stylesheet() !== $pack['source']['stylesheet'] ) {
		$warn( 'theme-differs the pack was made on the theme ' . show( $pack['source']['stylesheet'] ) . '; the target runs ' . show( get_stylesheet() ) );
	}
	$needed = array();
	foreach ( $posts as $item ) {
		if ( '' !== $item['template'] ) {
			$needed[ $item['template'] ][] = $item['type'] . ' ' . $item['path'];
		}
	}
	if ( $needed ) {
		$known = array();
		if ( wp_is_block_theme() ) {
			foreach ( get_block_templates( array(), 'wp_template' ) as $template ) {
				$known[] = $template->slug;
			}
		} else {
			foreach ( array_unique( array_column( $posts, 'type' ) ) as $type ) {
				$known = array_merge( $known, array_keys( wp_get_theme()->get_page_templates( null, $type ) ) );
			}
		}
		$missing = array_diff_key( $needed, array_flip( $known ) );
		if ( $missing ) {
			foreach ( $missing as $template => $users ) {
				echo 'MISSING_TEMPLATE ' . $template . ' used by ' . implode( ', ', $users ) . "\n";
			}
			$problems['template-missing'] = 'The active theme (' . get_stylesheet() . ') lacks ' . count( $missing ) . ' template(s) the pages use: deploy the theme first.';
		}
	}
	$registry = \WP_Block_Type_Registry::get_instance();
	foreach ( isset( $pack['blocks'] ) ? (array) $pack['blocks'] : array() as $name => $count ) {
		if ( ! $registry->is_registered( $name ) ) {
			$warn( 'block-not-registered ' . $name . ' uses=' . $count . ' (the target has no code for it)' );
		}
	}
	return $problems;
}

/**
 * Returns a problem when a published post would not get its slug: another post of the target holds it
 * where WordPress looks (a page of the same parent, or an attachment of that parent; a post
 * of the same type for other types). Drafts keep their slugs whatever else holds them.
 */
function check_slugs( array $posts, array $create, array $ours, array $by_path ) {
	global $wpdb;
	$taken = array();
	foreach ( array_keys( $create ) as $sid ) {
		$item = $posts[ $sid ];
		if ( '' === $item['slug'] || 'publish' !== $item['status'] ) {
			continue;
		}
		$parent = 0;
		if ( '' !== $item['parent_path'] ) {
			$parent_sid = $by_path[ $item['type'] ][ $item['parent_path'] ];
			if ( ! isset( $ours[ $parent_sid ] ) ) {
				continue; // Its parent is made in this run, and nothing is under it yet.
			}
			$parent = (int) $ours[ $parent_sid ]->ID;
		}
		if ( is_post_type_hierarchical( $item['type'] ) ) {
			$row = $wpdb->get_row( $wpdb->prepare( "SELECT ID, post_type, post_status FROM $wpdb->posts WHERE post_name = %s AND post_type IN (%s, 'attachment') AND post_parent = %d AND post_status NOT IN ('trash', 'auto-draft') LIMIT 1", $item['slug'], $item['type'], $parent ) );
		} else {
			$row = $wpdb->get_row( $wpdb->prepare( "SELECT ID, post_type, post_status FROM $wpdb->posts WHERE post_name = %s AND post_type = %s AND post_status NOT IN ('trash', 'auto-draft') LIMIT 1", $item['slug'], $item['type'] ) );
		}
		if ( $row ) {
			$taken[] = $item['type'] . ' ' . show( $item['path'] ) . ' cannot have its slug: ' . $row->post_type . ' id=' . $row->ID . ' (' . $row->post_status . ') holds it';
		}
	}
	foreach ( $taken as $line ) {
		echo 'CONFLICT ' . $line . "\n";
	}
	return $taken ? array( 'slug-taken' => count( $taken ) . ' slug(s) are held on the target by posts this tool did not make: move those to the trash, or rename them.' ) : array();
}

/**
 * Returns a problem when the target will not take a file of the pack. Each file goes through
 * the checks an upload does, on a temporary copy: the sideload prefilter, where a plugin such
 * as Safe SVG allows and cleans an SVG, then WordPress's own check of its type.
 */
function check_media_types( array $media, array $import, $pack_dir ) {
	$refused = array();
	foreach ( array_keys( $import ) as $sid ) {
		$name = wp_basename( $media[ $sid ]['file'] );
		$tmp  = wp_tempnam( $name );
		if ( ! $tmp || ! copy( $pack_dir . '/' . $media[ $sid ]['file'], $tmp ) ) {
			throw new Stop( 'media-check-failed', $name . ': could not make a temporary copy' );
		}
		$file = apply_filters(
			'wp_handle_sideload_prefilter',
			array(
				'name'     => $name,
				'tmp_name' => $tmp,
				'size'     => filesize( $tmp ),
				'error'    => 0,
			)
		);
		$ok = empty( $file['error'] );
		if ( $ok ) {
			$type = wp_check_filetype_and_ext( $file['tmp_name'], $file['name'] );
			$ok   = ( ! empty( $type['type'] ) && ! empty( $type['ext'] ) ) || current_user_can( 'unfiltered_upload' );
		}
		foreach ( array( $tmp, isset( $file['tmp_name'] ) ? $file['tmp_name'] : '' ) as $copy ) {
			if ( '' !== $copy && file_exists( $copy ) ) {
				unlink( $copy );
			}
		}
		if ( ! $ok ) {
			$refused[] = $media[ $sid ]['attached_file'] . ( empty( $file['error'] ) ? '' : ' (' . preg_replace( '/\s+/', ' ', wp_strip_all_tags( (string) $file['error'] ) ) . ')' );
		}
	}
	foreach ( $refused as $line ) {
		echo 'REFUSED_TYPE media ' . $line . "\n";
	}
	return $refused ? array( 'media-type-not-allowed' => 'The target does not accept ' . count( $refused ) . ' file(s) of the pack: an SVG needs a plugin that allows it, such as Safe SVG, active on the target.' ) : array();
}

/** Whether markup names, by address, a file this run imports again. */
function urls_renewed( $markup, array $media, array $import ) {
	foreach ( array_keys( $import ) as $sid ) {
		$folder = dirname( $media[ $sid ]['url'] );
		$name   = pathinfo( $media[ $sid ]['url'], PATHINFO_FILENAME );
		if ( false !== strpos( $markup, $folder . '/' . $name ) ) {
			return true;
		}
	}
	return false;
}

/**
 * The moment a published post of the pack was published, as GMT, or '' when the pack does not say
 * (a draft has none, and a pack made before dates were packed carries none).
 *
 * @param array $item A post of the pack.
 * @return string
 */
function published_at( array $item ) {
	if ( 'publish' !== $item['status'] || empty( $item['date_gmt'] ) || '0000-00-00 00:00:00' === $item['date_gmt'] ) {
		return '';
	}
	return (string) $item['date_gmt'];
}

/**
 * What each setting is to be: array( option => array( kind, source, id, show ) ). kind is
 * post or media (its target id is known once it exists) or value. id is the target value
 * when it is known now, else null.
 */
function settings_plan( array $settings, array $by_path, array $ours, array $ours_media ) {
	$plan = array();
	// A front page that was not packed leaves the setting alone: "page" with no page of the pack
	// behind it would show whatever page the target already names, or none.
	$front_page_missing = isset( $settings['show_on_front'] ) && 'page' === $settings['show_on_front'] && empty( $settings['page_on_front']['path'] );
	if ( ! empty( $settings['show_on_front'] ) && ! $front_page_missing ) {
		$plan['show_on_front'] = array(
			'kind' => 'value',
			'id'   => $settings['show_on_front'],
			'show' => $settings['show_on_front'],
		);
	}
	foreach ( array( 'page_on_front', 'page_for_posts' ) as $option ) {
		if ( empty( $settings[ $option ]['path'] ) ) {
			continue;
		}
		$path = $settings[ $option ]['path'];
		if ( ! isset( $by_path['page'][ $path ] ) ) {
			throw new Stop( 'pack-damaged', 'settings.json names page ' . $path . ', which is not in the pack' );
		}
		$sid             = $by_path['page'][ $path ];
		$plan[ $option ] = array(
			'kind'   => 'post',
			'source' => $sid,
			'id'     => isset( $ours[ $sid ] ) ? (int) $ours[ $sid ]->ID : null,
			'show'   => 'page ' . $path,
		);
	}
	foreach ( array( 'site_logo', 'site_icon' ) as $option ) {
		if ( empty( $settings[ $option ]['media'] ) ) {
			continue;
		}
		$sid             = (int) $settings[ $option ]['media'];
		$plan[ $option ] = array(
			'kind'   => 'media',
			'source' => $sid,
			'id'     => isset( $ours_media[ $sid ] ) && $ours_media[ $sid ]['done'] ? $ours_media[ $sid ]['id'] : null,
			'show'   => 'media from source id ' . $sid,
		);
	}
	return $plan;
}

/** The source's active plugins that are not active on the target, one line each. Reads only. */
function compare_plugins( array $plugins ) {
	require_once ABSPATH . 'wp-admin/includes/plugin.php';
	$active = array();
	foreach ( (array) get_option( 'active_plugins', array() ) as $file ) {
		$active[ plugin_slug( $file ) ] = true;
	}
	if ( is_multisite() ) {
		foreach ( array_keys( (array) get_site_option( 'active_sitewide_plugins', array() ) ) as $file ) {
			$active[ plugin_slug( $file ) ] = true;
		}
	}
	foreach ( array_keys( get_mu_plugins() ) as $file ) {
		$active[ plugin_slug( $file ) ] = true;
	}
	$installed = array();
	foreach ( array_keys( get_plugins() ) as $file ) {
		$installed[ plugin_slug( $file ) ] = true;
	}
	$missing = array();
	foreach ( $plugins as $plugin ) {
		if ( isset( $active[ $plugin['slug'] ] ) ) {
			continue;
		}
		$missing[] = 'missing ' . $plugin['slug'] . ' name=' . show( $plugin['name'] ) . ' version=' . show( $plugin['version'] ) . ' on_target=' . ( isset( $installed[ $plugin['slug'] ] ) ? 'installed-inactive' : 'not-installed' );
	}
	return $missing;
}

/** Imports one file of the pack as an attachment, in the year/month folder it had. */
function import_media( array $item, $pack_dir, $pack_id, $admin ) {
	$name = wp_basename( $item['file'] );
	$tmp  = wp_tempnam( $name );
	if ( ! $tmp || ! copy( $pack_dir . '/' . $item['file'], $tmp ) ) {
		throw new Stop( 'media-import-failed', $name . ': could not stage a copy' );
	}
	$time   = preg_match( '#^([0-9]{4}/[0-9]{2})/#', $item['attached_file'], $m ) ? $m[1] : null;
	$file   = array(
		'name'     => $name,
		'tmp_name' => $tmp,
		'size'     => filesize( $tmp ),
		'error'    => 0,
	);
	$upload = wp_handle_sideload( $file, array( 'test_form' => false ), $time );
	if ( isset( $upload['error'] ) ) {
		if ( file_exists( $tmp ) ) {
			unlink( $tmp );
		}
		throw new Stop( 'media-import-failed', $item['attached_file'] . ': ' . $upload['error'] );
	}
	$id = wp_insert_attachment(
		wp_slash(
			array(
				'post_mime_type' => $upload['type'],
				'guid'           => $upload['url'],
				'post_title'     => $item['title'],
				'post_excerpt'   => $item['caption'],
				'post_content'   => '',
				'post_status'    => 'inherit',
				'post_name'      => $item['slug'],
				'post_author'    => $admin,
				'meta_input'     => array(
					META_PACK   => $pack_id,
					META_SOURCE => (int) $item['source_id'],
				),
			)
		),
		$upload['file'],
		0,
		true
	);
	if ( is_wp_error( $id ) || ! $id ) {
		unlink( $upload['file'] );
		throw new Stop( 'media-import-failed', $item['attached_file'] . ': ' . ( is_wp_error( $id ) ? $id->get_error_message() : 'no id' ) );
	}
	wp_update_attachment_metadata( $id, wp_generate_attachment_metadata( $id, $upload['file'] ) );
	if ( '' !== $item['alt'] ) {
		update_post_meta( $id, '_wp_attachment_image_alt', wp_slash( $item['alt'] ) );
	}
	update_post_meta( $id, META_DONE, '1' );
	return (int) $id;
}

/**
 * Old address => new address, for every file of the pack: the file itself, its original
 * when the source had a scaled copy, and each size, matched by name and then by its width
 * and height. Then the source's home and site addresses become the target's.
 */
function url_map( array $media, array $map_media, array $source, callable $warn ) {
	$map = array();
	foreach ( $media as $sid => $item ) {
		$id      = $map_media[ $sid ];
		$new_url = wp_get_attachment_url( $id );
		$meta    = wp_get_attachment_metadata( $id );
		$meta    = is_array( $meta ) ? $meta : array();
		$old_dir = dirname( $item['url'] );
		$new_dir = dirname( $new_url );
		$pairs   = array( $item['url'] => $new_url );
		if ( '' !== $item['original_file'] ) {
			$original = wp_get_original_image_url( $id );
			$pairs[ $old_dir . '/' . $item['original_file'] ] = $original ? $original : $new_url;
		}
		foreach ( $item['sizes'] as $size_name => $size ) {
			$new = null;
			if ( ! empty( $meta['sizes'][ $size_name ]['file'] ) ) {
				$new = $new_dir . '/' . $meta['sizes'][ $size_name ]['file'];
			} elseif ( ! empty( $meta['sizes'] ) ) {
				foreach ( $meta['sizes'] as $candidate ) {
					if ( (int) $candidate['width'] === $size['width'] && (int) $candidate['height'] === $size['height'] ) {
						$new = $new_dir . '/' . $candidate['file'];
						break;
					}
				}
			}
			if ( null === $new ) {
				$new = $new_url;
				$warn( 'size-missing ' . $size_name . ' of ' . show( $item['attached_file'] ) . ' is not made on the target; its address points at the full file' );
			}
			// A size can be the file itself (an SVG's are): the file's own address keeps its mapping.
			if ( ! isset( $pairs[ $old_dir . '/' . $size['file'] ] ) ) {
				$pairs[ $old_dir . '/' . $size['file'] ] = $new;
			}
		}
		foreach ( $pairs as $old => $new ) {
			foreach ( scheme_variants( $old ) as $variant ) {
				$map[ $variant ] = $new;
			}
		}
	}
	foreach ( array(
		'siteurl' => site_url(),
		'home'    => home_url(),
	) as $key => $new ) {
		foreach ( scheme_variants( $source[ $key ] ) as $variant ) {
			if ( ! isset( $map[ $variant ] ) ) {
				$map[ $variant ] = untrailingslashit( $new );
			}
		}
	}
	return $map;
}

/**
 * The pack's markup with the target's ids and addresses, from the parsed block tree. Markup
 * that needs no change is returned as it was, byte for byte.
 */
function rewrite( $markup, array $map_media, array $map_post, array $urls, $where, callable $warn ) {
	$changed  = false;
	$swap     = function ( $text ) use ( $urls, &$changed ) {
		$new = strtr( $text, $urls );
		if ( $new !== $text ) {
			$changed = true;
		}
		return $new;
	};
	$blocks = walk_blocks(
		parse_blocks( $markup ),
		function ( $block ) use ( $map_media, $map_post, $where, $warn, $swap, &$changed ) {
			$block = map_block_ids(
				$block,
				function ( $id ) use ( $map_media, &$changed ) {
					if ( isset( $map_media[ $id ] ) && $map_media[ $id ] !== $id ) {
						$changed = true;
						return $map_media[ $id ];
					}
					return $id;
				},
				function ( $id, $kind ) use ( $map_post, $where, $warn, &$changed ) {
					if ( 'term' !== $kind && isset( $map_post[ $id ] ) ) {
						if ( $map_post[ $id ] !== $id ) {
							$changed = true;
						}
						return $map_post[ $id ];
					}
					$changed = true;
					$warn( 'ref-removed ' . $kind . ' id ' . $id . ' in ' . $where . ' names nothing the pack delivers; the id is taken out of the block' );
					return null;
				}
			);
			$block['attrs'] = map_attribute_strings( $block['attrs'], $swap );
			return map_block_html( $block, $swap );
		}
	);
	return $changed ? serialize_blocks( $blocks ) : $markup;
}

/**
 * Reads back everything the run wrote, and checks every reference in every post of the pack.
 * Returns how many references were checked; stops on anything that is not as intended.
 */
function read_back( array $posts, array $media, array $map_post, array $map_media, array $intended, array $written, array $relinked, array $edited, array $settings_values, array $pack, array $urls, callable $warn ) {
	$failures = array();
	$checked  = 0;

	// The target's files of the pack's attachments, by path under uploads.
	$uploads  = wp_get_upload_dir();
	$ours     = array_flip( $map_media );
	$files    = array();
	foreach ( $media as $sid => $item ) {
		$id       = $map_media[ $sid ];
		$attached = (string) get_post_meta( $id, '_wp_attached_file', true );
		$folder   = dirname( $attached );
		$folder   = '.' === $folder ? '' : $folder . '/';
		$files[ $attached ] = $id;
		$meta     = wp_get_attachment_metadata( $id );
		foreach ( ( is_array( $meta ) && ! empty( $meta['sizes'] ) ) ? $meta['sizes'] : array() as $size ) {
			$files[ $folder . $size['file'] ] = $id;
		}
		if ( ! empty( $meta['original_image'] ) ) {
			$files[ $folder . $meta['original_image'] ] = $id;
		}
		$original = wp_get_original_image_path( $id );
		$original = $original ? $original : get_attached_file( $id );
		if ( ! $original || ! file_exists( $original ) ) {
			$failures[] = 'media ' . $item['attached_file'] . ' id=' . $id . ' has no file';
			continue;
		}
		// The file has to be the pack's, byte for byte. An SVG is the exception: the plugin that
		// lets a site take SVGs (Safe SVG, for one) may clean it as it is uploaded.
		if ( hash_file( 'sha256', $original ) !== $item['sha256'] ) {
			if ( 'image/svg+xml' === $item['mime'] ) {
				$warn( 'file-changed-on-upload media ' . show( $item['attached_file'] ) . ' id=' . $id . ' differs from the file of the pack: the target rewrote this SVG as it was uploaded' );
			} else {
				$failures[] = 'media ' . $item['attached_file'] . ' id=' . $id . ' is not the file of the pack';
			}
		}
		if ( get_post_field( 'post_title', $id, 'raw' ) !== $item['title'] || get_post_field( 'post_excerpt', $id, 'raw' ) !== $item['caption'] || (string) get_post_meta( $id, '_wp_attachment_image_alt', true ) !== $item['alt'] ) {
			$failures[] = 'media ' . $item['attached_file'] . ' id=' . $id . ' has another title, caption or alt text than the pack';
		}
	}

	// What packing could not resolve is carried over as it was, and is not a failure here.
	$known_ids  = array();
	$known_urls = array();
	foreach ( $pack['unresolved'] as $item ) {
		if ( 'attachment-id' === $item['kind'] ) {
			$known_ids[ (int) $item['value'] ] = true;
		} elseif ( 'upload-url' === $item['kind'] || 'other-local-url' === $item['kind'] ) {
			$known_urls[ strtr( (string) $item['value'], $urls ) ] = true;
		}
	}
	$upload_bases = scheme_variants( $uploads['baseurl'] );
	$source_bases = array_unique( array_merge( scheme_variants( $pack['source']['home'] ), scheme_variants( $pack['source']['siteurl'] ) ) );

	foreach ( $posts as $sid => $item ) {
		$where  = $item['type'] . ' ' . show( $item['path'] );
		$target = get_post( $map_post[ $sid ] );
		if ( ! $target || $target->post_type !== $item['type'] ) {
			$failures[] = $where . ': no post on the target';
			continue;
		}
		$stored = (string) $target->post_content;
		if ( (string) get_post_meta( $target->ID, META_DONE, true ) === '' ) {
			$failures[] = $where . ' id=' . $target->ID . ' was not finished';
		}
		// A post kept from an earlier run and edited on the target since is the site's own now.
		if ( isset( $edited[ $sid ] ) ) {
			continue;
		}
		$parent = 0;
		if ( '' !== $item['parent_path'] ) {
			foreach ( $posts as $other_sid => $other ) {
				if ( $other['type'] === $item['type'] && $other['path'] === $item['parent_path'] ) {
					$parent = $map_post[ $other_sid ];
					break;
				}
			}
		}
		$expected = array(
			'post_name'   => $item['slug'],
			'post_parent' => (string) $parent,
		);
		if ( isset( $written[ $sid ] ) || isset( $relinked[ $sid ] ) ) {
			$expected['post_content'] = $intended[ $sid ];
		}
		if ( isset( $written[ $sid ] ) ) {
			$expected += array(
				'post_title'   => $item['title'],
				'post_status'  => $item['status'],
				'post_excerpt' => $item['excerpt'],
				'menu_order'   => (string) $item['menu_order'],
			);
			if ( '' !== published_at( $item ) ) {
				$expected['post_date_gmt'] = published_at( $item );
			}
			if ( (string) get_post_meta( $target->ID, '_wp_page_template', true ) !== $item['template'] ) {
				$failures[] = $where . ' id=' . $target->ID . ': the template was not stored as intended';
			}
			foreach ( $item['meta'] as $key => $value ) {
				if ( (string) get_post_meta( $target->ID, $key, true ) !== (string) $value ) {
					$failures[] = $where . ' id=' . $target->ID . ': ' . $key . ' was not stored as intended';
				}
			}
		}
		foreach ( $expected as $field => $value ) {
			if ( (string) $target->$field !== (string) $value ) {
				$failures[] = $where . ' id=' . $target->ID . ': ' . ( 'post_content' === $field ? 'the stored markup is not the markup written' : $field . ' is ' . show( $target->$field ) . ', not ' . show( $value ) );
			}
		}

		// Every reference in what the target now holds.
		$found = collect_ids( $stored );
		foreach ( $found['attachments'] as $id ) {
			++$checked;
			if ( isset( $ours[ $id ] ) ) {
				$file = get_attached_file( $id );
				if ( ! $file || ! file_exists( $file ) ) {
					$failures[] = $where . ': attachment ' . $id . ' has no file';
				}
			} elseif ( ! isset( $known_ids[ $id ] ) ) {
				$failures[] = $where . ': attachment id ' . $id . ' is not an attachment the pack delivered';
			}
		}
		foreach ( $found['posts'] as $id => $kind ) {
			++$checked;
			$ref = get_post( $id );
			if ( ! $ref || ( 'link' !== $kind && $ref->post_type !== $kind ) || ! in_array( (int) $id, $map_post, true ) ) {
				$failures[] = $where . ': ' . $kind . ' id ' . $id . ' is not a post the pack delivered';
			}
		}
		foreach ( urls_under( $stored, $upload_bases ) as $url => $relative ) {
			++$checked;
			if ( isset( $known_urls[ $url ] ) ) {
				continue;
			}
			if ( ! isset( $files[ $relative ] ) && ! isset( $files[ rawurldecode( $relative ) ] ) ) {
				$failures[] = $where . ': ' . $url . ' is not a file of an attachment the pack delivered';
			} elseif ( ! file_exists( trailingslashit( $uploads['basedir'] ) . rawurldecode( $relative ) ) ) {
				$failures[] = $where . ': ' . $url . ' has no file';
			}
		}
		foreach ( $source_bases as $base ) {
			if ( false !== strpos( $stored, $base . '/' ) || false !== strpos( $stored, $base . '"' ) ) {
				$warn( 'source-address-left ' . $where . ' still holds ' . $base );
			}
		}
	}

	foreach ( $settings_values as $option => $value ) {
		if ( (string) get_option( $option ) !== $value ) {
			$failures[] = 'setting ' . $option . ' was not stored as intended';
		}
	}

	if ( $failures ) {
		foreach ( $failures as $line ) {
			echo 'FAILED ' . $line . "\n";
		}
		throw new Stop( 'read-back', count( $failures ) . ' check(s) failed after writing. The posts and media are marked as this pack\'s, so a second run finds them.' );
	}
	return $checked;
}

try {
	deliver( __DIR__ );
} catch ( Stop $stop ) {
	echo 'DELIVERY_FAIL reason=' . $stop->reason . ( '' !== $stop->getMessage() ? ' ' . preg_replace( '/\s+/', ' ', $stop->getMessage() ) : '' ) . "\n";
} catch ( \Throwable $error ) {
	echo 'DELIVERY_FAIL reason=error ' . preg_replace( '/\s+/', ' ', $error->getMessage() . ' at ' . basename( $error->getFile() ) . ':' . $error->getLine() ) . "\n";
}
