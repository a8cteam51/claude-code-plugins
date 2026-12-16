<?php
/**
 * Theme setup.
 *
 * @package __SLUG__
 */

defined( 'ABSPATH' ) || exit;

/**
 * Turns on the post formats that stand in for Tumblr's post types, and the editor's stylesheet.
 */
function __PREFIX___setup() {
	add_theme_support( 'post-formats', array( 'image', 'gallery', 'link', 'audio', 'video', 'quote', 'chat' ) );
	add_editor_style( 'style.css' );
}
add_action( 'after_setup_theme', '__PREFIX___setup' );

/**
 * Enqueues the root stylesheet.
 */
function __PREFIX___enqueue_style() {
	wp_enqueue_style( '__SLUG__-style', get_stylesheet_uri(), array(), wp_get_theme()->get( 'Version' ) );
}
add_action( 'wp_enqueue_scripts', '__PREFIX___enqueue_style' );

/**
 * Loads one stylesheet per block type, on the pages that use the block.
 */
function __PREFIX___block_styles() {
	$stylesheets = array(
		'core/audio'        => 'core-audio.css',
		'core/list'         => 'core-list.css',
		'core/post-content' => 'core-post-content.css',
		'core/post-title'   => 'core-post-title.css',
	);

	foreach ( $stylesheets as $block => $file ) {
		wp_enqueue_block_style(
			$block,
			array(
				'handle' => '__SLUG__-' . basename( $file, '.css' ),
				'src'    => get_theme_file_uri( "assets/css/blocks/$file" ),
				'path'   => get_theme_file_path( "assets/css/blocks/$file" ),
				'ver'    => wp_get_theme()->get( 'Version' ),
			)
		);
	}
}
add_action( 'init', '__PREFIX___block_styles' );

/**
 * Points the title of a link post at the first address in its content, as Tumblr does.
 *
 * @param string   $html     The rendered title.
 * @param array    $block    The parsed block.
 * @param WP_Block $instance The block instance.
 * @return string The title.
 */
function __PREFIX___link_post_title( $html, $block, $instance ) {
	$post_id = $instance->context['postId'] ?? 0;
	$url     = has_post_format( 'link', $post_id ) ? get_url_in_content( get_post_field( 'post_content', $post_id ) ) : false;
	$title   = new WP_HTML_Tag_Processor( $html );

	if ( $url && $title->next_tag( 'a' ) ) {
		$title->set_attribute( 'href', esc_url( $url ) );
	}

	return $title->get_updated_html();
}
add_filter( 'render_block_core/post-title', '__PREFIX___link_post_title', 10, 3 );
