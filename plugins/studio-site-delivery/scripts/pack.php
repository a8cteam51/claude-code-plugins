<?php
/**
 * pack.php — reads a Studio site's content into a pack. It writes nothing to the database.
 *
 * pack.sh copies this file, lib.php and a job.json into a folder of their own inside the
 * site directory and runs it with
 *
 *   studio wp --skip-plugins --skip-themes eval-file <folder>/pack.php
 *
 * job.json holds { "post_types": [ ... ] }. The pack is written to <folder>/pack/, which
 * pack.sh then moves to where it was asked to go. The last line printed is
 *   PACK_OK pack=<id> <post-type>=<n>... media=<n> defaults_skipped=<n> status_skipped=<n> unresolved=<n>
 * or PACK_FAIL reason=<why>.
 */

namespace StudioSiteDelivery;

require __DIR__ . '/lib.php';

const PACKED_STATUSES = array( 'publish', 'draft' );

// Types that are not content a page names, or that this tool is not for.
const REFUSED_TYPES = array( 'attachment', 'revision', 'nav_menu_item', 'customize_changeset', 'oembed_cache', 'user_request', 'wp_template', 'wp_template_part', 'wp_global_styles', 'wp_font_family', 'wp_font_face' );

function pack_site( $dir ) {
	global $wpdb, $wp_version;

	$job = read_json( $dir . '/job.json' );
	if ( ! $job || empty( $job['post_types'] ) || ! is_array( $job['post_types'] ) ) {
		throw new Stop( 'no-job' );
	}
	$out = $dir . '/pack';
	foreach ( array( '', '/posts', '/media' ) as $sub ) {
		if ( ! is_dir( $out . $sub ) && ! mkdir( $out . $sub ) ) {
			throw new Stop( 'pack-dir-not-writable', $out . $sub );
		}
	}

	$types = array_values( array_unique( array_map( 'strval', $job['post_types'] ) ) );
	foreach ( $types as $type ) {
		if ( in_array( $type, REFUSED_TYPES, true ) ) {
			throw new Stop( 'post-type-not-packable', 'type=' . $type );
		}
		// Plugins are not loaded, so a plugin's type is not registered: a type has to have rows.
		if ( ! in_array( $type, array( 'page', 'wp_block', 'wp_navigation' ), true ) && ! $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM $wpdb->posts WHERE post_type = %s", $type ) ) ) {
			throw new Stop( 'unknown-post-type', 'type=' . $type . ' (the site has no post of this type)' );
		}
	}

	// From the table, not WP_Query: nothing a plugin does to a query applies.
	$rows = $wpdb->get_results(
		$wpdb->prepare(
			"SELECT * FROM $wpdb->posts WHERE post_type IN (" . implode( ',', array_fill( 0, count( $types ), '%s' ) ) . ") AND post_status NOT IN ('auto-draft', 'trash', 'inherit') ORDER BY ID ASC",
			$types
		)
	);

	$packed           = array();
	$skipped_defaults = array();
	$skipped_status   = array();
	foreach ( $rows as $row ) {
		$default = wordpress_default( $row );
		if ( '' !== $default ) {
			$skipped_defaults[] = $row->post_type . ' ' . $row->ID . ' ' . $default;
			continue;
		}
		if ( ! in_array( $row->post_status, PACKED_STATUSES, true ) ) {
			$key                    = $row->post_type . ' ' . $row->post_status;
			$skipped_status[ $key ] = isset( $skipped_status[ $key ] ) ? $skipped_status[ $key ] + 1 : 1;
			continue;
		}
		$packed[ (int) $row->ID ] = $row;
	}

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
				throw new Stop( 'parent-not-packed', $row->post_type . ' ' . $id . ' (' . show( $row->post_name ) . ') sits under post ' . $parent . ', which is not in the pack: it is a WordPress default, or neither published nor a draft. Move the page, or publish its parent, and pack again.' );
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
				$attached[ $row->meta_value ]     = (int) $row->post_id;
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

	$media      = array();
	$unresolved = array();
	$blocks     = array();
	$note       = function ( $where, $kind, $value ) use ( &$unresolved ) {
		$unresolved[] = array(
			'post'  => $where,
			'kind'  => $kind,
			'value' => $value,
		);
	};

	foreach ( $packed as $id => $row ) {
		$where = $row->post_type . ' ' . ( '' !== $paths[ $id ] ? $paths[ $id ] : '#' . $id );
		$found = collect_ids( $row->post_content );
		foreach ( $found['attachments'] as $attachment_id ) {
			if ( 'attachment' === get_post_type( $attachment_id ) ) {
				$media[ $attachment_id ] = true;
			} else {
				$note( $where, 'attachment-id', $attachment_id );
			}
		}
		foreach ( $found['posts'] as $post_id => $kind ) {
			if ( ! isset( $packed[ $post_id ] ) ) {
				$note( $where, $kind . '-ref', $post_id );
			}
		}
		foreach ( $found['terms'] as $term_id ) {
			$note( $where, 'term-ref', $term_id );
		}
		foreach ( urls_under( $row->post_content, $upload_bases ) as $url => $relative ) {
			$files = $index();
			if ( isset( $files[ $relative ] ) || isset( $files[ rawurldecode( $relative ) ] ) ) {
				$media[ isset( $files[ $relative ] ) ? $files[ $relative ] : $files[ rawurldecode( $relative ) ] ] = true;
			} else {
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
		if ( 'attachment' === get_post_type( $attachment_id ) ) {
			$media[ $attachment_id ] = true;
			$settings[ $option ]     = array( 'media' => $attachment_id );
		} else {
			$note( 'setting ' . $option, 'attachment-id', $attachment_id );
		}
	}

	ksort( $media );
	$media_count = 0;
	foreach ( array_keys( $media ) as $attachment_id ) {
		$attachment = get_post( $attachment_id );
		$original   = wp_get_original_image_path( $attachment_id );
		if ( ! $original ) {
			$original = get_attached_file( $attachment_id );
		}
		if ( ! $original || ! is_readable( $original ) ) {
			$note( 'media ' . $attachment_id, 'media-file-missing', (string) get_post_meta( $attachment_id, '_wp_attached_file', true ) );
			if ( isset( $settings['site_logo']['media'] ) && $attachment_id === $settings['site_logo']['media'] ) {
				$settings['site_logo'] = null;
			}
			if ( isset( $settings['site_icon']['media'] ) && $attachment_id === $settings['site_icon']['media'] ) {
				$settings['site_icon'] = null;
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
		$item = array(
			'source_id'     => $attachment_id,
			'file'          => $folder . '/' . $name,
			'attached_file' => (string) get_post_meta( $attachment_id, '_wp_attached_file', true ),
			'url'           => (string) wp_get_attachment_url( $attachment_id ),
			'original_file' => empty( $meta['original_image'] ) ? '' : (string) $meta['original_image'],
			'slug'          => $attachment->post_name,
			'title'         => $attachment->post_title,
			'caption'       => $attachment->post_excerpt,
			'alt'           => (string) get_post_meta( $attachment_id, '_wp_attachment_image_alt', true ),
			'mime'          => $attachment->post_mime_type,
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
		$meta     = array();
		if ( 'wp_block' === $row->post_type ) {
			$sync = (string) get_post_meta( $id, 'wp_pattern_sync_status', true );
			if ( '' !== $sync ) {
				$meta['wp_pattern_sync_status'] = $sync;
			}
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
			'date_gmt'       => $row->post_date_gmt, // The moment it was published; the target writes its local time from this.
			'excerpt'        => $row->post_excerpt,
			'menu_order'     => (int) $row->menu_order,
			'template'       => 'default' === $template ? '' : $template,
			'meta'           => (object) $meta,
			'content'        => 'posts/' . $base . '.html',
			'content_sha256' => hash( 'sha256', $row->post_content ),
		);
		if ( false === file_put_contents( $out . '/posts/' . $base . '.html', $row->post_content ) || ! write_json( $out . '/posts/' . $base . '.json', $item ) ) {
			throw new Stop( 'pack-dir-not-writable', $out . '/posts' );
		}
		++$counts[ $row->post_type ];
	}
	$counts['media'] = $media_count;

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

	// What the site holds in its database that is not content of a page: the delivery does
	// not move it, and the report says so.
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
		'counts'      => $counts,
		'skipped'     => array(
			'wordpress_defaults' => $skipped_defaults,
			'other_status'       => (object) $skipped_status,
			'not_packed'         => $not_packed,
		),
		'blocks'      => (object) $blocks,
		'unresolved'  => $unresolved,
	);
	if ( ! write_json( $out . '/settings.json', $settings ) || ! write_json( $out . '/plugins.json', $plugins ) || ! write_json( $out . '/pack.json', $pack ) ) {
		throw new Stop( 'pack-dir-not-writable', $out );
	}

	foreach ( $skipped_defaults as $line ) {
		echo 'SKIPPED default ' . $line . "\n";
	}
	foreach ( $skipped_status as $key => $count ) {
		echo 'SKIPPED status ' . $key . ' count=' . $count . "\n";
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
	echo $line . ' defaults_skipped=' . count( $skipped_defaults ) . ' status_skipped=' . array_sum( $skipped_status ) . ' unresolved=' . count( $unresolved ) . "\n";
}

try {
	pack_site( __DIR__ );
} catch ( Stop $stop ) {
	echo 'PACK_FAIL reason=' . $stop->reason . ( '' !== $stop->getMessage() ? ' ' . preg_replace( '/\s+/', ' ', $stop->getMessage() ) : '' ) . "\n";
} catch ( \Throwable $error ) {
	echo 'PACK_FAIL reason=error ' . preg_replace( '/\s+/', ' ', $error->getMessage() ) . "\n";
}
