<?php
/**
 * pack.php — reads a Studio site's content into a pack. It writes nothing to the database.
 *
 * pack.sh copies this file, lib.php and a job.json into a folder of their own inside the
 * site directory and runs it with
 *
 *   studio wp --skip-plugins --skip-themes eval-file <folder>/pack.php
 *
 * It packs the site as it stands: every post of every post type but the ones REFUSED_TYPES
 * names, in every status but trash, with its terms, featured image, meta and comments; the
 * whole media library; every term; every user, without a password; and the Settings screens'
 * values. The pack is written to <folder>/pack/, which pack.sh then moves to where it was
 * asked to go. The last line printed is
 *   PACK_OK pack=<id> <post-type>=<n>... media=<n> terms=<n> comments=<n> users=<n> defaults_skipped=<n> unresolved=<n>
 * or PACK_FAIL reason=<why>.
 */

namespace StudioSiteDelivery;

require __DIR__ . '/lib.php';

// Rows of these statuses are not posts anyone wrote, or are in the trash.
const UNPACKED_STATUSES = "'auto-draft', 'trash', 'inherit'";

// The user meta carried with a user: the fields of the profile screen.
const USER_META = array( 'first_name', 'last_name', 'nickname', 'description', 'locale' );

/** The rows of a meta table for one object, as [ key, raw value ] pairs, in the order they were added. */
function meta_pairs( $table, $column, $id ) {
	global $wpdb;
	$pairs = array();
	foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT meta_key, meta_value FROM $table WHERE $column = %d ORDER BY meta_id ASC", $id ) ) as $row ) {
		if ( carried_meta( $row->meta_key ) ) {
			$pairs[] = array( $row->meta_key, (string) $row->meta_value );
		}
	}
	return $pairs;
}

/** "?, ?, ?" for a list of values in a prepared IN clause. */
function placeholders( array $values, $kind = '%s' ) {
	return implode( ',', array_fill( 0, count( $values ), $kind ) );
}

function pack_site( $dir ) {
	global $wpdb, $wp_version;

	$job = read_json( $dir . '/job.json' );
	if ( ! $job ) {
		throw new Stop( 'no-job' );
	}
	$out = $dir . '/pack';
	foreach ( array( '', '/posts', '/media' ) as $sub ) {
		if ( ! is_dir( $out . $sub ) && ! mkdir( $out . $sub ) ) {
			throw new Stop( 'pack-dir-not-writable', $out . $sub );
		}
	}

	// Every post type that has posts, from the table: plugins are not loaded, so a plugin's
	// type is not registered here, and its posts are packed all the same.
	$types   = array();
	$refused = array();
	foreach ( $wpdb->get_results( "SELECT post_type, COUNT(*) AS n FROM $wpdb->posts WHERE post_status NOT IN (" . UNPACKED_STATUSES . ') GROUP BY post_type ORDER BY post_type' ) as $row ) {
		if ( in_array( $row->post_type, REFUSED_TYPES, true ) ) {
			$refused[ $row->post_type ] = (int) $row->n;
		} else {
			$types[] = $row->post_type;
		}
	}

	// From the table, not WP_Query: nothing a plugin does to a query applies.
	$rows = $types ? $wpdb->get_results(
		$wpdb->prepare(
			"SELECT * FROM $wpdb->posts WHERE post_type IN (" . placeholders( $types ) . ') AND post_status NOT IN (' . UNPACKED_STATUSES . ') ORDER BY ID ASC',
			$types
		)
	) : array();

	$packed           = array();
	$skipped_defaults = array();
	foreach ( $rows as $row ) {
		$default = wordpress_default( $row );
		if ( '' !== $default ) {
			$skipped_defaults[] = $row->post_type . ' ' . $row->ID . ' ' . $default;
			continue;
		}
		$packed[ (int) $row->ID ] = $row;
	}

	$unresolved = array();
	$note       = function ( $where, $kind, $value ) use ( &$unresolved ) {
		$unresolved[] = array(
			'post'  => $where,
			'kind'  => $kind,
			'value' => $value,
		);
	};

	// A post's path: its slug under its parents' slugs. The target finds a parent by it.
	$paths   = array();
	$path_of = function ( $id ) use ( &$path_of, &$paths, $packed ) {
		if ( isset( $paths[ $id ] ) ) {
			return $paths[ $id ];
		}
		$row    = $packed[ $id ];
		$parent = (int) $row->post_parent;
		$path   = $row->post_name;
		if ( $parent ) {
			if ( ! isset( $packed[ $parent ] ) ) {
				throw new Stop( 'parent-not-packed', $row->post_type . ' ' . $id . ' (' . show( $row->post_name ) . ') sits under post ' . $parent . ', which is not in the pack: it is a WordPress default, in the trash, or of a type that is not packed. Move the post, or restore its parent, and pack again.' );
			}
			if ( '' === $packed[ $parent ]->post_name ) {
				throw new Stop( 'parent-without-slug', $row->post_type . ' ' . $id . ' sits under post ' . $parent . ', which has no slug. Give it one and pack again.' );
			}
			$path = $path_of( $parent ) . '/' . $row->post_name;
		}
		$paths[ $id ] = $path;
		return $path;
	};
	foreach ( array_keys( $packed ) as $id ) {
		$path_of( $id );
	}

	$uploads      = wp_get_upload_dir(); // Unlike wp_upload_dir(), makes no folder.
	$upload_bases = scheme_variants( $uploads['baseurl'] );
	$own_bases    = array_unique( array_merge( scheme_variants( get_option( 'home' ) ), scheme_variants( get_option( 'siteurl' ) ) ) );

	// The whole media library.
	$media = array();
	foreach ( $wpdb->get_col( "SELECT ID FROM $wpdb->posts WHERE post_type = 'attachment' AND post_status = 'inherit' ORDER BY ID ASC" ) as $attachment_id ) {
		$media[ (int) $attachment_id ] = true;
	}

	// Every file the media library knows, by its path under uploads: originals, sizes, and
	// last each attachment's own file, so that it wins over a size of the same name.
	$file_index = null;
	$index      = function () use ( &$file_index, $wpdb ) {
		if ( null !== $file_index ) {
			return $file_index;
		}
		$file_index = array();
		$attached   = array();
		$rows       = $wpdb->get_results( "SELECT m.post_id, m.meta_key, m.meta_value FROM $wpdb->postmeta m JOIN $wpdb->posts p ON p.ID = m.post_id WHERE p.post_type = 'attachment' AND m.meta_key IN ('_wp_attached_file', '_wp_attachment_metadata')" );
		$file_of    = array();
		foreach ( $rows as $row ) {
			if ( '_wp_attached_file' === $row->meta_key ) {
				$attached[ $row->meta_value ]   = (int) $row->post_id;
				$file_of[ (int) $row->post_id ] = $row->meta_value;
			}
		}
		foreach ( $rows as $row ) {
			if ( '_wp_attached_file' === $row->meta_key ) {
				continue;
			}
			$meta = maybe_unserialize( $row->meta_value );
			// A PDF's metadata names its preview images and no file of its own: they sit beside the PDF.
			$beside = ! empty( $meta['file'] ) ? $meta['file'] : ( isset( $file_of[ (int) $row->post_id ] ) ? $file_of[ (int) $row->post_id ] : '' );
			if ( ! is_array( $meta ) || '' === $beside ) {
				continue;
			}
			$folder = dirname( $beside );
			$folder = '.' === $folder ? '' : $folder . '/';
			if ( ! empty( $meta['original_image'] ) ) {
				$file_index[ $folder . $meta['original_image'] ] = (int) $row->post_id;
			}
			if ( ! empty( $meta['sizes'] ) && is_array( $meta['sizes'] ) ) {
				foreach ( $meta['sizes'] as $size ) {
					if ( ! empty( $size['file'] ) ) {
						$file_index[ $folder . $size['file'] ] = (int) $row->post_id;
					}
				}
			}
		}
		$file_index = array_merge( $file_index, $attached );
		return $file_index;
	};

	// Every term but the Site Editor's and the classic menus'.
	$terms     = array();
	$term_rows = $wpdb->get_results(
		$wpdb->prepare(
			"SELECT t.term_id, t.name, t.slug, tt.taxonomy, tt.description, tt.parent FROM $wpdb->terms t JOIN $wpdb->term_taxonomy tt ON tt.term_id = t.term_id WHERE tt.taxonomy NOT IN (" . placeholders( REFUSED_TAXONOMIES ) . ') ORDER BY t.term_id ASC',
			REFUSED_TAXONOMIES
		)
	);
	foreach ( $term_rows as $row ) {
		$terms[ (int) $row->term_id ] = $row;
	}
	$term_paths   = array();
	$term_path_of = function ( $id ) use ( &$term_path_of, &$term_paths, $terms ) {
		if ( isset( $term_paths[ $id ] ) ) {
			return $term_paths[ $id ];
		}
		$row    = $terms[ $id ];
		$parent = (int) $row->parent;
		$path   = $row->slug;
		if ( $parent && isset( $terms[ $parent ] ) && $terms[ $parent ]->taxonomy === $row->taxonomy ) {
			$path = $term_path_of( $parent ) . '/' . $row->slug;
		}
		$term_paths[ $id ] = $path;
		return $path;
	};
	$term_items = array();
	foreach ( $terms as $id => $row ) {
		$parent = (int) $row->parent;
		if ( $parent && ( ! isset( $terms[ $parent ] ) || $terms[ $parent ]->taxonomy !== $row->taxonomy ) ) {
			$note( 'term ' . $row->taxonomy . ' ' . $row->slug, 'term-parent-not-packed', $parent );
			$parent = 0;
		}
		$term_items[] = array(
			'source_id'   => $id,
			'taxonomy'    => $row->taxonomy,
			'name'        => $row->name,
			'slug'        => $row->slug,
			'path'        => $term_path_of( $id ),
			'description' => $row->description,
			'parent'      => $parent,
			'meta'        => meta_pairs( $wpdb->termmeta, 'term_id', $id ),
		);
	}

	$blocks = array();
	foreach ( $packed as $id => $row ) {
		$where = $row->post_type . ' ' . ( '' !== $paths[ $id ] ? $paths[ $id ] : '#' . $id );
		$found = collect_ids( $row->post_content );
		foreach ( $found['attachments'] as $attachment_id ) {
			if ( ! isset( $media[ $attachment_id ] ) ) {
				$note( $where, 'attachment-id', $attachment_id );
			}
		}
		foreach ( $found['posts'] as $post_id => $kind ) {
			if ( ! isset( $packed[ $post_id ] ) ) {
				$note( $where, $kind . '-ref', $post_id );
			}
		}
		foreach ( $found['terms'] as $term_id ) {
			if ( ! isset( $terms[ $term_id ] ) ) {
				$note( $where, 'term-ref', $term_id );
			}
		}
		foreach ( urls_under( $row->post_content, $upload_bases ) as $url => $relative ) {
			$files = $index();
			if ( ! isset( $files[ $relative ] ) && ! isset( $files[ rawurldecode( $relative ) ] ) ) {
				$note( $where, 'upload-url', $url );
			}
		}
		// A local address that is not the site's own now: an earlier port or domain of it.
		if ( preg_match_all( '#https?://(?:localhost|127\.0\.0\.1|[a-z0-9-]+\.local)(?::[0-9]+)?(?=[/"\'\s<>)]|$)[^"\'\s<>()]*#i', $row->post_content, $matches ) ) {
			foreach ( array_unique( $matches[0] ) as $url ) {
				$own = false;
				foreach ( $own_bases as $base ) {
					if ( $url === $base || 0 === strpos( $url, $base . '/' ) ) {
						$own = true;
					}
				}
				if ( ! $own ) {
					$note( $where, 'other-local-url', $url );
				}
			}
		}
		foreach ( block_names( $row->post_content ) as $name => $count ) {
			$blocks[ $name ] = isset( $blocks[ $name ] ) ? $blocks[ $name ] + $count : $count;
		}
	}

	$users     = array();
	$user_ids  = array();
	foreach ( $wpdb->get_results( "SELECT * FROM $wpdb->users ORDER BY ID ASC" ) as $row ) {
		$user  = get_userdata( (int) $row->ID );
		$meta  = array();
		foreach ( USER_META as $key ) {
			$meta[ $key ] = (string) get_user_meta( (int) $row->ID, $key, true );
		}
		$users[]                       = array(
			'source_id'    => (int) $row->ID,
			'login'        => $row->user_login,
			'email'        => $row->user_email,
			'nicename'     => $row->user_nicename,
			'url'          => $row->user_url,
			'registered'   => $row->user_registered,
			'display_name' => $row->display_name,
			'roles'        => $user ? array_values( $user->roles ) : array(),
			'meta'         => $meta,
		);
		$user_ids[ (int) $row->ID ] = true;
	}

	$settings = array( 'show_on_front' => (string) get_option( 'show_on_front' ) );
	foreach ( array( 'page_on_front', 'page_for_posts' ) as $option ) {
		$page_id             = (int) get_option( $option );
		$settings[ $option ] = null;
		if ( ! $page_id ) {
			continue;
		}
		if ( isset( $packed[ $page_id ] ) && 'page' === $packed[ $page_id ]->post_type && '' !== $paths[ $page_id ] ) {
			$settings[ $option ] = array( 'path' => $paths[ $page_id ] );
		} else {
			$note( 'setting ' . $option, 'page-not-packed', $page_id );
		}
	}
	foreach ( array( 'site_logo', 'site_icon' ) as $option ) {
		$attachment_id       = (int) get_option( $option );
		$settings[ $option ] = null;
		if ( ! $attachment_id ) {
			continue;
		}
		if ( isset( $media[ $attachment_id ] ) ) {
			$settings[ $option ] = array( 'media' => $attachment_id );
		} else {
			$note( 'setting ' . $option, 'attachment-id', $attachment_id );
		}
	}
	$sticky = array();
	foreach ( (array) get_option( 'sticky_posts', array() ) as $post_id ) {
		if ( isset( $packed[ (int) $post_id ] ) ) {
			$sticky[] = (int) $post_id;
		} else {
			$note( 'setting sticky_posts', 'post-not-packed', (int) $post_id );
		}
	}
	$settings['sticky_posts']     = array( 'posts' => $sticky );
	$default_category             = (int) get_option( 'default_category' );
	$settings['default_category'] = isset( $terms[ $default_category ] ) ? array( 'term' => $default_category ) : null;
	// Report only: the delivery names the modules the target has off.
	$settings['jetpack_modules']  = array_values( (array) get_option( 'jetpack_active_modules', array() ) );
	$settings['values']           = array();
	foreach ( VALUE_SETTINGS as $option ) {
		$value = get_option( $option, null );
		if ( null !== $value && ( is_scalar( $value ) ) ) {
			$settings['values'][ $option ] = (string) $value;
		}
	}

	$media_count = 0;
	foreach ( array_keys( $media ) as $attachment_id ) {
		$attachment = get_post( $attachment_id );
		$original   = wp_get_original_image_path( $attachment_id );
		if ( ! $original ) {
			$original = get_attached_file( $attachment_id );
		}
		if ( ! $original || ! is_readable( $original ) ) {
			$note( 'media ' . $attachment_id, 'media-file-missing', (string) get_post_meta( $attachment_id, '_wp_attached_file', true ) );
			unset( $media[ $attachment_id ] );
			foreach ( array( 'site_logo', 'site_icon' ) as $option ) {
				if ( isset( $settings[ $option ]['media'] ) && $attachment_id === $settings[ $option ]['media'] ) {
					$settings[ $option ] = null;
				}
			}
			continue;
		}
		$meta   = wp_get_attachment_metadata( $attachment_id );
		$meta   = is_array( $meta ) ? $meta : array();
		$name   = wp_basename( $original );
		$folder = 'media/' . $attachment_id;
		if ( ! is_dir( $out . '/' . $folder ) && ! mkdir( $out . '/' . $folder ) ) {
			throw new Stop( 'pack-dir-not-writable', $out . '/' . $folder );
		}
		if ( ! copy( $original, $out . '/' . $folder . '/' . $name ) ) {
			throw new Stop( 'media-copy-failed', 'attachment ' . $attachment_id );
		}
		$sizes = array();
		if ( ! empty( $meta['sizes'] ) && is_array( $meta['sizes'] ) ) {
			foreach ( $meta['sizes'] as $size_name => $size ) {
				if ( ! empty( $size['file'] ) ) {
					$sizes[ $size_name ] = array(
						'file'   => $size['file'],
						'width'  => isset( $size['width'] ) ? (int) $size['width'] : 0,
						'height' => isset( $size['height'] ) ? (int) $size['height'] : 0,
					);
				}
			}
		}
		$parent = (int) $attachment->post_parent;
		$item   = array(
			'source_id'     => $attachment_id,
			'file'          => $folder . '/' . $name,
			'attached_file' => (string) get_post_meta( $attachment_id, '_wp_attached_file', true ),
			'url'           => (string) wp_get_attachment_url( $attachment_id ),
			'original_file' => empty( $meta['original_image'] ) ? '' : (string) $meta['original_image'],
			'slug'          => $attachment->post_name,
			'title'         => $attachment->post_title,
			'caption'       => $attachment->post_excerpt,
			'description'   => $attachment->post_content,
			'alt'           => (string) get_post_meta( $attachment_id, '_wp_attachment_image_alt', true ),
			'mime'          => $attachment->post_mime_type,
			'author'        => (int) $attachment->post_author,
			'parent'        => isset( $packed[ $parent ] ) ? $parent : 0,
			'date_gmt'      => $attachment->post_date_gmt,
			'sha256'        => hash_file( 'sha256', $original ),
			'bytes'         => filesize( $original ),
			'width'         => isset( $meta['width'] ) ? (int) $meta['width'] : 0,
			'height'        => isset( $meta['height'] ) ? (int) $meta['height'] : 0,
			'sizes'         => $sizes,
		);
		if ( ! write_json( $out . '/media/' . $attachment_id . '.json', $item ) ) {
			throw new Stop( 'pack-dir-not-writable', $out . '/media' );
		}
		++$media_count;
	}

	$counts = array_fill_keys( $types, 0 );
	foreach ( $packed as $id => $row ) {
		$base     = $row->post_type . '-' . $id;
		$template = (string) get_post_meta( $id, '_wp_page_template', true );
		$where    = $row->post_type . ' ' . ( '' !== $paths[ $id ] ? $paths[ $id ] : '#' . $id );

		$featured     = (int) get_post_meta( $id, '_thumbnail_id', true );
		if ( $featured && ! isset( $media[ $featured ] ) ) {
			$note( $where, 'featured-image', $featured );
			$featured = 0;
		}
		$post_terms = array();
		foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT tt.taxonomy, tt.term_id FROM $wpdb->term_relationships tr JOIN $wpdb->term_taxonomy tt ON tt.term_taxonomy_id = tr.term_taxonomy_id WHERE tr.object_id = %d ORDER BY tr.term_order ASC, tt.term_id ASC", $id ) ) as $relation ) {
			if ( isset( $terms[ (int) $relation->term_id ] ) ) {
				$post_terms[ $relation->taxonomy ][] = (int) $relation->term_id;
			}
		}
		$author = (int) $row->post_author;
		if ( $author && ! isset( $user_ids[ $author ] ) ) {
			$note( $where, 'author-not-a-user', $author );
			$author = 0;
		}
		$parent = (int) $row->post_parent;
		$item   = array(
			'source_id'      => $id,
			'type'           => $row->post_type,
			'title'          => $row->post_title,
			'slug'           => $row->post_name,
			'path'           => $paths[ $id ],
			'parent_path'    => $parent ? $paths[ $parent ] : '',
			'status'         => $row->post_status,
			'date_gmt'       => $row->post_date_gmt, // The moment it was published or scheduled; the target writes its local time from this.
			'excerpt'        => $row->post_excerpt,
			'menu_order'     => (int) $row->menu_order,
			'author'         => $author,
			'comment_status' => $row->comment_status,
			'ping_status'    => $row->ping_status,
			'password'       => $row->post_password,
			'mime_type'      => $row->post_mime_type,
			'template'       => 'default' === $template ? '' : $template,
			'featured'       => $featured,
			'terms'          => (object) $post_terms,
			'meta'           => meta_pairs( $wpdb->postmeta, 'post_id', $id ),
			'url'            => ( 'publish' === $row->post_status && in_array( $row->post_type, array( 'post', 'page' ), true ) ) ? (string) get_permalink( $id ) : '',
			'content'        => 'posts/' . $base . '.html',
			'content_sha256' => hash( 'sha256', $row->post_content ),
		);
		if ( false === file_put_contents( $out . '/posts/' . $base . '.html', $row->post_content ) || ! write_json( $out . '/posts/' . $base . '.json', $item ) ) {
			throw new Stop( 'pack-dir-not-writable', $out . '/posts' );
		}
		++$counts[ $row->post_type ];
	}

	// The comments on the packed posts, but spam and the trash.
	$comments         = array();
	$skipped_comments = array();
	if ( $packed ) {
		$post_ids     = array_keys( $packed );
		$comment_rows = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $wpdb->comments WHERE comment_post_ID IN (" . placeholders( $post_ids, '%d' ) . ') ORDER BY comment_ID ASC', $post_ids ) );
		$kept         = array();
		foreach ( $comment_rows as $row ) {
			if ( in_array( (string) $row->comment_approved, array( '0', '1' ), true ) ) {
				$kept[ (int) $row->comment_ID ] = $row;
			} else {
				$skipped_comments[ $row->comment_approved ] = isset( $skipped_comments[ $row->comment_approved ] ) ? $skipped_comments[ $row->comment_approved ] + 1 : 1;
			}
		}
		foreach ( $kept as $comment_id => $row ) {
			$parent = (int) $row->comment_parent;
			if ( $parent && ! isset( $kept[ $parent ] ) ) {
				$note( 'comment ' . $comment_id, 'comment-parent-not-packed', $parent );
				$parent = 0;
			}
			$user = (int) $row->user_id;
			$comments[] = array(
				'source_id'    => $comment_id,
				'post'         => (int) $row->comment_post_ID,
				'parent'       => $parent,
				'author'       => $row->comment_author,
				'author_email' => $row->comment_author_email,
				'author_url'   => $row->comment_author_url,
				'author_ip'    => $row->comment_author_IP,
				'date_gmt'     => $row->comment_date_gmt,
				'content'      => $row->comment_content,
				'karma'        => (int) $row->comment_karma,
				'approved'     => (string) $row->comment_approved,
				'agent'        => $row->comment_agent,
				'type'         => $row->comment_type,
				'user'         => isset( $user_ids[ $user ] ) ? $user : 0,
				'meta'         => meta_pairs( $wpdb->commentmeta, 'comment_id', $comment_id ),
			);
		}
	}

	$counts['media']    = $media_count;
	$counts['terms']    = count( $term_items );
	$counts['comments'] = count( $comments );
	$counts['users']    = count( $users );

	require_once ABSPATH . 'wp-admin/includes/plugin.php';
	$installed = get_plugins();
	$plugins   = array();
	foreach ( (array) get_option( 'active_plugins', array() ) as $file ) {
		$plugins[] = array(
			'file'    => $file,
			'slug'    => plugin_slug( $file ),
			'name'    => isset( $installed[ $file ]['Name'] ) ? $installed[ $file ]['Name'] : '',
			'version' => isset( $installed[ $file ]['Version'] ) ? $installed[ $file ]['Version'] : '',
		);
	}

	// What the site holds in its database that is not packed, for the report. Site Editor
	// changes belong in the theme's files (fold-site-editor.sh) before a pack is made.
	$not_packed = array();
	foreach ( array( 'wp_template', 'wp_template_part' ) as $type ) {
		$not_packed[ $type ] = (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM $wpdb->posts WHERE post_type = %s AND post_status = 'publish'", $type ) );
	}
	$not_packed['wp_global_styles'] = 0;
	foreach ( $wpdb->get_col( "SELECT post_content FROM $wpdb->posts WHERE post_type = 'wp_global_styles' AND post_status = 'publish'" ) as $styles ) {
		$styles = json_decode( $styles, true );
		if ( is_array( $styles ) && ( ! empty( $styles['styles'] ) || ! empty( $styles['settings'] ) ) ) {
			++$not_packed['wp_global_styles'];
		}
	}
	foreach ( array( 'nav_menu_item', 'wp_font_family', 'customize_changeset' ) as $type ) {
		$not_packed[ $type ] = isset( $refused[ $type ] ) ? $refused[ $type ] : 0;
	}

	$pack_id = wp_generate_uuid4();
	$pack    = array(
		'format'      => FORMAT,
		'pack_id'     => $pack_id,
		'created_gmt' => gmdate( 'Y-m-d\TH:i:s\Z' ),
		'source'      => array(
			'home'        => (string) get_option( 'home' ),
			'siteurl'     => (string) get_option( 'siteurl' ),
			'uploads_url' => (string) $uploads['baseurl'],
			'wp_version'  => $wp_version,
			'stylesheet'  => (string) get_option( 'stylesheet' ),
			'template'    => (string) get_option( 'template' ),
		),
		'post_types'  => $types,
		'taxonomies'  => array_values( array_unique( array_column( $term_items, 'taxonomy' ) ) ),
		'counts'      => $counts,
		'skipped'     => array(
			'wordpress_defaults' => $skipped_defaults,
			'comments'           => (object) $skipped_comments,
			'not_packed'         => $not_packed,
		),
		'blocks'      => (object) $blocks,
		'unresolved'  => $unresolved,
	);
	if ( ! write_json( $out . '/terms.json', $term_items ) || ! write_json( $out . '/comments.json', $comments ) || ! write_json( $out . '/users.json', $users ) || ! write_json( $out . '/settings.json', $settings ) || ! write_json( $out . '/plugins.json', $plugins ) || ! write_json( $out . '/pack.json', $pack ) ) {
		throw new Stop( 'pack-dir-not-writable', $out );
	}

	foreach ( $skipped_defaults as $line ) {
		echo 'SKIPPED default ' . $line . "\n";
	}
	foreach ( $skipped_comments as $status => $count ) {
		echo 'SKIPPED comments status=' . $status . ' count=' . $count . "\n";
	}
	foreach ( $not_packed as $type => $count ) {
		if ( $count ) {
			echo 'NOT_PACKED ' . $type . ' count=' . $count . "\n";
		}
	}
	foreach ( $unresolved as $item ) {
		echo 'UNRESOLVED ' . $item['kind'] . ' in ' . show( $item['post'] ) . ' ' . show( $item['value'] ) . "\n";
	}

	$line = 'PACK_OK pack=' . $pack_id;
	foreach ( $counts as $key => $count ) {
		$line .= ' ' . $key . '=' . $count;
	}
	echo $line . ' defaults_skipped=' . count( $skipped_defaults ) . ' unresolved=' . count( $unresolved ) . "\n";
}

try {
	pack_site( __DIR__ );
} catch ( Stop $stop ) {
	echo 'PACK_FAIL reason=' . $stop->reason . ( '' !== $stop->getMessage() ? ' ' . preg_replace( '/\s+/', ' ', $stop->getMessage() ) : '' ) . "\n";
} catch ( \Throwable $error ) {
	echo 'PACK_FAIL reason=error ' . preg_replace( '/\s+/', ' ', $error->getMessage() . ' at ' . basename( $error->getFile() ) . ':' . $error->getLine() ) . "\n";
}
