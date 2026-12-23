<?php
/**
 * store-inventory.php — what a live store's extensions print, before its theme is replaced.
 *
 * Reads and prints, and writes nothing. store-inventory.sh runs it on a Studio site. On a host,
 * whoever has access runs it as it is: wp eval-file store-inventory.php
 *
 *   PAGE     cart and checkout: made of blocks or of a shortcode
 *   PLUGIN   what each WooCommerce extension declares for the cart and checkout blocks
 *   HOOK     a callback that an extension or the theme has on a hook of WooCommerce's templates,
 *            with the template that runs the hook, and what becomes of it on block pages
 *   FIELDS   a callback on a filter of the classic checkout form's fields
 *
 * The word after HOOK says what a theme of block templates does with the hook:
 *
 *   gone     the classic cart or checkout runs it, and the block cart and checkout do not (one of
 *            checkout/terms.php still runs on the page that pays for an existing order)
 *   runs     WooCommerce's block code names it; `in` is the file, which says when it runs
 *   kept     it is on the account page, or the page that pays for an existing order, which are
 *            the classic ones in a block theme too
 *   depends  on the block a template uses: some of the product blocks draw the classic template
 *
 * The verdict is read from the installed WooCommerce's files. A callback that is added only
 * while a page is being answered (on wp or template_redirect) is not registered here, and is
 * not listed.
 *
 * Last line: H2BT_STORE_OK ... or H2BT_STORE_FAIL reason=...
 */

if ( ! class_exists( 'WooCommerce' ) || ! defined( 'WC_ABSPATH' ) ) {
	echo "H2BT_STORE_FAIL reason=no-woocommerce\n";
	exit;
}

$h2bt_files = static function ( $dir ) {
	$files = array();
	if ( is_dir( $dir ) ) {
		foreach ( new RecursiveIteratorIterator( new RecursiveDirectoryIterator( $dir, FilesystemIterator::SKIP_DOTS ) ) as $file ) {
			if ( 'php' === $file->getExtension() ) {
				$files[] = wp_normalize_path( $file->getPathname() );
			}
		}
	}
	sort( $files );
	return $files;
};
$h2bt_root = trailingslashit( wp_normalize_path( WC_ABSPATH ) );

foreach ( array( 'cart', 'checkout' ) as $h2bt_page ) {
	$h2bt_post = get_post( wc_get_page_id( $h2bt_page ) );
	$h2bt_kind = 'other';
	if ( ! $h2bt_post ) {
		$h2bt_kind = 'missing';
	} elseif ( has_block( "woocommerce/{$h2bt_page}", $h2bt_post ) ) {
		$h2bt_kind = 'blocks';
	} elseif ( has_shortcode( $h2bt_post->post_content, "woocommerce_{$h2bt_page}" ) || has_block( 'woocommerce/classic-shortcode', $h2bt_post ) ) {
		$h2bt_kind = 'shortcode';
	}
	echo "PAGE {$h2bt_page} {$h2bt_kind}\n";
}

$h2bt_counts = array(
	'compatible'   => 0,
	'incompatible' => 0,
	'uncertain'    => 0,
);
if ( class_exists( 'Automattic\WooCommerce\Internal\Features\FeaturesController' ) && did_action( 'woocommerce_init' ) ) {
	$h2bt_declared = wc_get_container()->get( Automattic\WooCommerce\Internal\Features\FeaturesController::class )->get_compatible_plugins_for_feature( 'cart_checkout_blocks', true );
	foreach ( array( 'incompatible', 'uncertain', 'compatible' ) as $h2bt_answer ) {
		foreach ( $h2bt_declared[ $h2bt_answer ] ?? array() as $h2bt_plugin ) {
			++$h2bt_counts[ $h2bt_answer ];
			echo "PLUGIN {$h2bt_answer} {$h2bt_plugin}\n";
		}
	}
} else {
	echo "PLUGIN unknown (this WooCommerce does not keep the list)\n";
}

// Where a callback was written: the plugin or theme its file is in.
$h2bt_owner = static function ( $callback ) use ( $h2bt_root ) {
	try {
		if ( is_string( $callback ) && false !== strpos( $callback, '::' ) ) {
			$callback = explode( '::', $callback, 2 );
		}
		if ( is_array( $callback ) ) {
			$name       = ( is_object( $callback[0] ) ? get_class( $callback[0] ) : $callback[0] ) . '::' . $callback[1];
			$reflection = method_exists( $callback[0], $callback[1] ) ? new ReflectionMethod( $callback[0], $callback[1] ) : new ReflectionClass( $callback[0] );
		} elseif ( is_object( $callback ) && ! $callback instanceof Closure ) {
			$name       = get_class( $callback );
			$reflection = new ReflectionClass( $callback );
		} else {
			$name       = is_string( $callback ) ? $callback : 'closure';
			$reflection = new ReflectionFunction( $callback );
		}
	} catch ( ReflectionException $error ) {
		return array( 'unknown', 'unknown' );
	}
	$file = wp_normalize_path( (string) $reflection->getFileName() );
	if ( 'closure' === $name ) {
		$name = 'closure@' . basename( $file ) . ':' . $reflection->getStartLine();
	}
	if ( '' === $file || 0 === strpos( $file, $h2bt_root ) || 0 === strpos( $file, wp_normalize_path( ABSPATH . WPINC ) ) ) {
		return array( '', $name );
	}
	foreach ( array(
		'mu-plugin' => WPMU_PLUGIN_DIR,
		'plugin'    => WP_PLUGIN_DIR,
		'theme'     => get_theme_root(),
	) as $kind => $dir ) {
		$dir = trailingslashit( wp_normalize_path( $dir ) );
		$at  = 0 === strpos( $file, $dir ) ? $dir : trailingslashit( wp_normalize_path( (string) realpath( $dir ) ) );
		if ( '/' !== $at && 0 === strpos( $file, $at ) ) {
			return array( $kind . ':' . strtok( substr( $file, strlen( $at ) ), '/' ), $name );
		}
	}
	return array( 'file:' . basename( $file ), $name );
};

$h2bt_callbacks = static function ( $hook ) use ( $h2bt_owner ) {
	global $wp_filter;
	$found = array();
	foreach ( isset( $wp_filter[ $hook ] ) ? $wp_filter[ $hook ]->callbacks : array() as $priority => $callbacks ) {
		foreach ( $callbacks as $callback ) {
			list( $owner, $name ) = $h2bt_owner( $callback['function'] );
			if ( '' !== $owner ) {
				$found[] = "{$owner} {$name} priority={$priority}";
			}
		}
	}
	return $found;
};

// The hooks this WooCommerce's own templates run. A name that ends in _ is the start of one.
$h2bt_hooks = array();
foreach ( $h2bt_files( $h2bt_root . 'templates' ) as $h2bt_file ) {
	$h2bt_template = substr( $h2bt_file, strlen( $h2bt_root . 'templates/' ) );
	if ( preg_match( '#^(emails|block-notices|notices|parts|templates)/#', $h2bt_template ) ) {
		continue;
	}
	preg_match_all( '/do_action\(\s*([\'"])([a-z0-9_]+)\1/', (string) file_get_contents( $h2bt_file ), $h2bt_match );
	foreach ( array_unique( $h2bt_match[2] ) as $h2bt_name ) {
		$h2bt_hooks[ $h2bt_name ][] = $h2bt_template;
	}
}

// ClassicTemplate is the block that prints the old templates: what it runs is no block page.
$h2bt_block_code = array();
foreach ( $h2bt_files( $h2bt_root . 'src/Blocks' ) as $h2bt_file ) {
	if ( 'ClassicTemplate.php' !== basename( $h2bt_file ) ) {
		$h2bt_block_code[ basename( $h2bt_file ) ] = ( $h2bt_block_code[ basename( $h2bt_file ) ] ?? '' ) . preg_replace( '#/\*.*?\*/#s', '', (string) file_get_contents( $h2bt_file ) );
	}
}
$h2bt_named = static function ( $hook ) use ( $h2bt_block_code ) {
	$files = array();
	foreach ( $h2bt_block_code as $file => $code ) {
		if ( false !== strpos( $code, "'{$hook}'" ) || false !== strpos( $code, "\"{$hook}\"" ) ) {
			$files[] = $file;
		}
	}
	return $files ? implode( ',', $files ) : 'no';
};

$h2bt_verdict = static function ( $hook, $templates ) use ( $h2bt_named ) {
	$files = $h2bt_named( $hook );
	if ( 'no' !== $files ) {
		return array( 'runs', " in={$files}" );
	}
	// The checkout block hands an order that is still to be paid to the classic form.
	if ( preg_grep( '#^(myaccount|order)/|^checkout/(form-pay|order-receipt|form-verify-email)\.php$#', $templates ) ) {
		return array( 'kept', '' );
	}
	return array( preg_grep( '#^(cart|checkout)/#', $templates, PREG_GREP_INVERT ) ? 'depends' : 'gone', '' );
};

global $wp_filter;
$h2bt_verdicts = array(
	'gone'    => 0,
	'runs'    => 0,
	'kept'    => 0,
	'depends' => 0,
);
$h2bt_lines    = array_fill_keys( array_keys( $h2bt_verdicts ), array() );
foreach ( $h2bt_hooks as $h2bt_hook => $h2bt_templates ) {
	$h2bt_names = array( $h2bt_hook );
	if ( '_' === substr( $h2bt_hook, -1 ) ) {
		$h2bt_names = array_filter(
			array_keys( $wp_filter ),
			static function ( $name ) use ( $h2bt_hook, $h2bt_hooks ) {
				return 0 === strpos( $name, $h2bt_hook ) && ! isset( $h2bt_hooks[ $name ] );
			}
		);
	}
	list( $h2bt_answer, $h2bt_in ) = $h2bt_verdict( $h2bt_hook, $h2bt_templates );
	foreach ( $h2bt_names as $h2bt_name ) {
		foreach ( $h2bt_callbacks( $h2bt_name ) as $h2bt_callback ) {
			++$h2bt_verdicts[ $h2bt_answer ];
			$h2bt_lines[ $h2bt_answer ][] = "HOOK {$h2bt_answer} {$h2bt_name} {$h2bt_callback} template=" . implode( ',', $h2bt_templates ) . $h2bt_in;
		}
	}
}
// What goes away comes first.
foreach ( array_keys( $h2bt_verdicts ) as $h2bt_answer ) {
	sort( $h2bt_lines[ $h2bt_answer ] );
	echo $h2bt_lines[ $h2bt_answer ] ? implode( "\n", $h2bt_lines[ $h2bt_answer ] ) . "\n" : '';
}

$h2bt_fields = 0;
foreach ( array( 'woocommerce_checkout_fields', 'woocommerce_billing_fields', 'woocommerce_shipping_fields' ) as $h2bt_filter ) {
	foreach ( $h2bt_callbacks( $h2bt_filter ) as $h2bt_callback ) {
		++$h2bt_fields;
		echo "FIELDS {$h2bt_filter} {$h2bt_callback}\n";
	}
}

echo 'H2BT_STORE_OK woocommerce=' . WC()->version . " compatible={$h2bt_counts['compatible']} incompatible={$h2bt_counts['incompatible']} uncertain={$h2bt_counts['uncertain']} gone={$h2bt_verdicts['gone']} runs={$h2bt_verdicts['runs']} kept={$h2bt_verdicts['kept']} depends={$h2bt_verdicts['depends']} fields={$h2bt_fields}\n";
