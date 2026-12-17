<?php
/**
 * Fills a Playground site with the sample posts, laid out in blocks as Automattic/tumblr-theme-garden
 * reads them: the first quote block, "Label: line" paragraphs, the first image and then its caption.
 */
require_once '/wordpress/wp-load.php';
require_once ABSPATH . 'wp-admin/includes/image.php';

wp_set_current_user( 1 );
kses_remove_filters();

$uploads = wp_upload_dir()['basedir'] . '/sample';
$sample  = json_decode( file_get_contents( "$uploads/posts.json" ), true );

foreach ( get_posts( array( 'post_type' => array( 'post', 'page', 'wp_navigation' ), 'post_status' => 'any', 'numberposts' => -1 ) ) as $existing ) {
	wp_delete_post( $existing->ID, true );
}

$media = array();
foreach ( array( 'avatar.png', 'photo-1.jpg', 'photo-2.jpg', 'photo-3.jpg' ) as $file ) {
	$media[ $file ] = wp_insert_attachment( array( 'post_title' => $file, 'post_mime_type' => wp_check_filetype( $file )['type'], 'post_status' => 'inherit' ), "$uploads/$file" );
	update_post_meta( $media[ $file ], '_wp_attachment_image_alt', 'Sample photo' );
	wp_update_attachment_metadata( $media[ $file ], wp_generate_attachment_metadata( $media[ $file ], "$uploads/$file" ) );
}

$image = static fn( string $file ) => sprintf(
	'<!-- wp:image {"id":%1$d,"sizeSlug":"full","linkDestination":"none"} --><figure class="wp-block-image size-full"><img src="%2$s" alt="Sample photo" class="wp-image-%1$d"/></figure><!-- /wp:image -->',
	$media[ $file ],
	wp_get_attachment_url( $media[ $file ] )
);
$paragraph = static fn( string $text ) => "<!-- wp:paragraph --><p>$text</p><!-- /wp:paragraph -->";
$block     = static function ( array $part ) use ( $paragraph ) {
	list( $kind, $value ) = $part;
	switch ( $kind ) {
		case 'h2':
			return "<!-- wp:heading --><h2 class=\"wp-block-heading\">$value</h2><!-- /wp:heading -->";
		case 'list':
			return '<!-- wp:list --><ul class="wp-block-list">' . implode( '', array_map( static fn( $item ) => "<!-- wp:list-item --><li>$item</li><!-- /wp:list-item -->", $value ) ) . '</ul><!-- /wp:list -->';
		case 'quote':
			return '<!-- wp:quote --><blockquote class="wp-block-quote">' . $paragraph( $value ) . '</blockquote><!-- /wp:quote -->';
	}
	return $paragraph( $value );
};
$url     = static fn( string $file ) => wp_upload_dir()['baseurl'] . "/sample/$file";
$formats = array( 'photo' => 'image', 'photoset' => 'gallery', 'quote' => 'quote', 'link' => 'link', 'chat' => 'chat', 'audio' => 'audio', 'video' => 'video' );

foreach ( $sample['posts'] as $index => $post ) {
	$content = implode( '', array_map( $block, $post['content'] ) );
	switch ( $post['type'] ) {
		case 'photo':
			$content = $image( $post['images'][0] ) . $content;
			break;
		case 'photoset':
			$content = '<!-- wp:gallery {"linkTo":"none"} --><figure class="wp-block-gallery has-nested-images columns-default is-cropped">' . implode( '', array_map( $image, $post['images'] ) ) . '</figure><!-- /wp:gallery -->' . $content;
			break;
		case 'quote':
			$content = '<!-- wp:quote --><blockquote class="wp-block-quote">' . $paragraph( $post['quote'] ) . "<cite>{$post['source']}</cite></blockquote><!-- /wp:quote -->";
			break;
		case 'chat':
			$content = implode( '', array_map( static fn( $line ) => $paragraph( "<strong>{$line[0]}:</strong> {$line[1]}" ), $post['lines'] ) );
			break;
		case 'audio':
			$content = '<!-- wp:audio --><figure class="wp-block-audio"><audio controls src="' . $url( 'audio.mp3' ) . '"></audio></figure><!-- /wp:audio -->' . $content;
			break;
		case 'video':
			$content = '<!-- wp:video --><figure class="wp-block-video"><video controls poster="' . $url( 'photo-1.jpg' ) . '" src="' . $url( 'video.mp4' ) . '"></video></figure><!-- /wp:video -->' . $content;
			break;
	}
	$id = wp_insert_post(
		array(
			'post_title'     => $post['title'],
			'post_content'   => $content,
			'post_status'    => 'publish',
			'post_date'      => gmdate( 'Y-m-d H:i:s', time() - ( $index + 1 ) * DAY_IN_SECONDS ),
			'tags_input'     => $sample['tags'],
			'comment_status' => 'open',
		)
	);
	if ( isset( $formats[ $post['type'] ] ) ) {
		set_post_format( $id, $formats[ $post['type'] ] );
	}
	foreach ( $sample['comments'] as $comment ) {
		wp_insert_comment( array( 'comment_post_ID' => $id, 'comment_author' => $comment['author'], 'comment_author_email' => 'sample@example.com', 'comment_content' => $comment['text'], 'comment_approved' => 1 ) );
	}
}
foreach ( $sample['pages'] as $order => $page ) {
	wp_insert_post( array( 'post_type' => 'page', 'post_title' => $page['title'], 'post_content' => implode( '', array_map( $block, $page['content'] ) ), 'post_status' => 'publish', 'menu_order' => $order, 'comment_status' => 'closed' ) );
}

update_option( 'blogname', $sample['title'] );
update_option( 'blogdescription', $sample['description'] );
update_option( 'posts_per_page', __PER_PAGE__ );
update_option( 'site_logo', __LOGO__ ? $media['avatar.png'] : 0 );
switch_theme( '__SLUG__' );
