<?php
/**
 * fold-site-editor.php — finds the Site Editor changes stored in a site's database for its
 * active theme, and with mode "save" writes them into the theme's files through Create Block
 * Theme's save route, which then removes them from the database.
 *
 * fold-site-editor.sh copies this file, lib.php and a job.json ({ "mode": "inspect" | "save" })
 * into a folder inside the site directory and runs it with `studio wp eval-file`. The last line
 * printed is FOLD_STATE ... (inspect), FOLD_SAVED ... (save) or FOLD_FAIL reason=<why>.
 */

namespace StudioSiteDelivery;

require __DIR__ . '/lib.php';

/**
 * What the database holds that changes the active theme: templates and parts made or edited in
 * the Site Editor, global styles with something in them, and fonts activated in the editor.
 */
function site_editor_changes() {
	$found = array(
		'templates' => array(),
		'parts'     => array(),
		'styles'    => false,
		'fonts'     => array(),
	);
	foreach ( get_block_templates( array(), 'wp_template' ) as $template ) {
		if ( 'custom' === $template->source ) {
			$found['templates'][] = $template->slug . ( $template->has_theme_file ? '' : ' (new)' );
		}
	}
	foreach ( get_block_templates( array(), 'wp_template_part' ) as $part ) {
		if ( 'custom' === $part->source ) {
			$found['parts'][] = $part->slug . ( $part->has_theme_file ? '' : ' (new)' );
		}
	}
	$user = \WP_Theme_JSON_Resolver::get_user_data()->get_raw_data();
	// An empty record is stored when an editor first loads; it changes nothing.
	$found['styles'] = ! empty( $user['styles'] ) || ! empty( array_diff_key( isset( $user['settings'] ) ? (array) $user['settings'] : array(), array( 'typography' => true ) ) ) || ! empty( array_diff_key( isset( $user['settings']['typography'] ) ? (array) $user['settings']['typography'] : array(), array( 'fontFamilies' => true ) ) );
	foreach ( isset( $user['settings']['typography']['fontFamilies']['custom'] ) ? (array) $user['settings']['typography']['fontFamilies']['custom'] : array() as $family ) {
		$found['fonts'][] = isset( $family['name'] ) ? $family['name'] : ( isset( $family['slug'] ) ? $family['slug'] : '?' );
	}
	return $found;
}

/**
 * The value Create Block Theme wrote, in the form the theme had it: a preset it wrote as a
 * CSS variable goes back to the var:preset| reference it was, keys keep their order (new
 * ones last), and $schema stays the theme's. Only what the user changed then differs.
 */
function keep_form( $old, $new, $top = false ) {
	if ( is_string( $old ) && is_string( $new ) && 0 === strpos( $old, 'var:' ) && 'var(--wp--' . str_replace( '|', '--', substr( $old, 4 ) ) . ')' === $new ) {
		return $old;
	}
	if ( is_object( $old ) && is_object( $new ) ) {
		$out = new \stdClass();
		foreach ( get_object_vars( $old ) as $key => $value ) {
			if ( property_exists( $new, $key ) ) {
				$out->$key = ( $top && '$schema' === $key ) ? $value : keep_form( $value, $new->$key );
			}
		}
		foreach ( get_object_vars( $new ) as $key => $value ) {
			if ( ! property_exists( $out, $key ) ) {
				$out->$key = $value;
			}
		}
		return $out;
	}
	if ( is_array( $old ) && is_array( $new ) ) {
		foreach ( $new as $index => $value ) {
			if ( array_key_exists( $index, $old ) ) {
				$new[ $index ] = keep_form( $old[ $index ], $value );
			}
		}
		return $new;
	}
	return $new;
}

/** Writes theme.json back in the theme's form; returns whether it changed the file. */
function restore_theme_json_form( $file, $before ) {
	$old = json_decode( $before );
	$now = (string) file_get_contents( $file );
	$new = json_decode( $now );
	if ( ! is_object( $old ) || ! is_object( $new ) ) {
		echo "FOLD_NOTE theme.json was not read as JSON before or after the save; left as Create Block Theme wrote it\n";
		return false;
	}
	$json = json_encode( keep_form( $old, $new, true ), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );
	if ( preg_match( '/^\{\R(\t)/', $before ) ) {
		$json = preg_replace_callback(
			'/^(?: {4})+/m',
			function ( $m ) {
				return str_repeat( "\t", strlen( $m[0] ) / 4 );
			},
			$json
		);
	}
	$json .= preg_match( '/\R$/', $before ) ? "\n" : '';
	if ( $json === $now ) {
		return false;
	}
	file_put_contents( $file, $json );
	return true;
}

function cbt_state() {
	require_once ABSPATH . 'wp-admin/includes/plugin.php';
	foreach ( array_keys( get_plugins() ) as $file ) {
		if ( 'create-block-theme' === plugin_slug( $file ) ) {
			return is_plugin_active( $file ) ? 'active' : 'inactive';
		}
	}
	return 'absent';
}

function state_line( array $found ) {
	return 'templates=' . count( $found['templates'] ) . ' parts=' . count( $found['parts'] ) . ' styles=' . ( $found['styles'] ? 1 : 0 ) . ' fonts=' . count( $found['fonts'] );
}

function fold( $dir ) {
	$job = read_json( $dir . '/job.json' );
	if ( ! $job || ! isset( $job['mode'] ) ) {
		throw new Stop( 'no-job' );
	}
	$found = site_editor_changes();

	if ( 'inspect' === $job['mode'] ) {
		foreach ( $found['templates'] as $slug ) {
			echo 'FOLD_ITEM template ' . $slug . "\n";
		}
		foreach ( $found['parts'] as $slug ) {
			echo 'FOLD_ITEM part ' . $slug . "\n";
		}
		if ( $found['styles'] ) {
			echo "FOLD_ITEM styles global styles saved in the Site Editor\n";
		}
		foreach ( $found['fonts'] as $name ) {
			echo 'FOLD_ITEM font ' . show( $name ) . "\n";
		}
		echo 'FOLD_STATE theme=' . get_stylesheet() . ' theme_dir=' . get_stylesheet_directory() . ' cbt=' . cbt_state() . ' ' . state_line( $found ) . "\n";
		return;
	}

	if ( 'save' !== $job['mode'] ) {
		throw new Stop( 'no-job', 'mode ' . $job['mode'] );
	}
	if ( 'active' !== cbt_state() ) {
		throw new Stop( 'cbt-not-active' );
	}
	$admin = first_administrator();
	if ( ! $admin ) {
		throw new Stop( 'no-administrator' );
	}
	wp_set_current_user( $admin );

	// Create Block Theme rewrites the whole theme.json in its own form; it is put back after.
	$theme_json = get_stylesheet_directory() . '/theme.json';
	$before     = is_readable( $theme_json ) ? (string) file_get_contents( $theme_json ) : '';

	$templates = $found['templates'] || $found['parts'];
	$request   = new \WP_REST_Request( 'POST', '/create-block-theme/v1/save' );
	foreach (
		array(
			'saveTemplates'             => $templates,
			'processOnlySavedTemplates' => true,
			'saveStyle'                 => $found['styles'] || (bool) $found['fonts'],
			'saveFonts'                 => (bool) $found['fonts'],
			'savePatterns'              => false, // It would turn every synced pattern into a theme file.
			'localizeText'              => false,
			'localizeImages'            => false, // The images stay media-library items, delivered with the content.
			'removeNavRefs'             => true, // A menu's id is the local site's; the theme names its menus by slug.
			'removeTaxQuery'            => false,
		) as $key => $value
	) {
		$request->set_param( $key, $value );
	}
	$response = rest_do_request( $request );
	if ( $response->is_error() || 200 !== $response->get_status() ) {
		$error = $response->as_error();
		throw new Stop( 'save-failed', 'status=' . $response->get_status() . ' ' . ( $error ? $error->get_error_message() : '' ) );
	}

	if ( '' !== $before && is_readable( $theme_json ) && restore_theme_json_form( $theme_json, $before ) ) {
		echo "FOLD_NOTE theme.json written back in the theme's own form: its preset references, key order, \$schema and indentation\n";
	}

	wp_get_theme()->cache_delete();
	\WP_Theme_JSON_Resolver::clean_cached_data();
	$left = site_editor_changes();
	if ( $left['templates'] || $left['parts'] || ( $found['styles'] && $left['styles'] ) ) {
		throw new Stop( 'not-cleared', 'the database still holds ' . state_line( $left ) . ' after the save' );
	}
	echo 'FOLD_SAVED ' . state_line( $found ) . "\n";
}

try {
	fold( __DIR__ );
} catch ( Stop $stop ) {
	echo 'FOLD_FAIL reason=' . $stop->reason . ( '' !== $stop->getMessage() ? ' ' . preg_replace( '/\s+/', ' ', $stop->getMessage() ) : '' ) . "\n";
} catch ( \Throwable $error ) {
	echo 'FOLD_FAIL reason=error ' . preg_replace( '/\s+/', ' ', $error->getMessage() . ' at ' . basename( $error->getFile() ) . ':' . $error->getLine() ) . "\n";
}
