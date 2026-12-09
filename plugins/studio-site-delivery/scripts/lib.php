<?php
/**
 * lib.php — what pack.php and deliver.php share.
 *
 * pack.sh and deliver.sh copy this file beside the script they run, which loads it with
 * require. Everything is in a namespace of its own, so nothing here can meet a function of
 * a plugin on the site.
 *
 * It holds the definitions both sides have to agree on: which posts are WordPress's own
 * defaults, and where block markup names an attachment or another post by its id.
 */

namespace StudioSiteDelivery;

const FORMAT = 1;

// Post meta on the target. A post or attachment that carries META_PACK was made by that pack.
const META_PACK   = '_studio_site_delivery_pack';
const META_SOURCE = '_studio_site_delivery_source_id';
// On a post: the sha256 of the content the delivery wrote. On an attachment: 1. A post or
// attachment of the pack without it was left half made by a run that stopped.
const META_DONE = '_studio_site_delivery_done';

// Content a post holds between its creation and the writing of its real content.
const PENDING_CONTENT = '<!-- studio-site-delivery: pending -->';

// The attribute of each block that holds an attachment id.
const ATTACHMENT_ID_ATTRIBUTES = array(
	'core/image'      => 'id',
	'core/cover'      => 'id',
	'core/video'      => 'id',
	'core/audio'      => 'id',
	'core/file'       => 'id',
	'core/media-text' => 'mediaId',
);

/**
 * Says whether a post is one WordPress makes by itself, and so is neither packed nor counted
 * against an empty target. Returns what it is, or '' for a post that is content.
 *
 * - the Sample Page: a published page with the slug sample-page, never edited;
 * - the Privacy Policy draft: the draft page the wp_page_for_privacy_policy option names, never edited;
 * - Hello World: a published post with the slug hello-world, never edited;
 * - the navigation menu core makes when a site has none: a wp_navigation post with the slug
 *   navigation (or navigation-2 and so on) whose whole content is a Page List block.
 *
 * "Never edited" means its modified time is its creation time.
 */
function wordpress_default( $post ) {
	$unedited = $post->post_date === $post->post_modified;
	if ( 'page' === $post->post_type && 'sample-page' === $post->post_name && 'publish' === $post->post_status && $unedited ) {
		return 'sample-page';
	}
	if ( 'page' === $post->post_type && 'draft' === $post->post_status && $unedited && (int) get_option( 'wp_page_for_privacy_policy' ) === (int) $post->ID ) {
		return 'privacy-policy-draft';
	}
	if ( 'post' === $post->post_type && 'hello-world' === $post->post_name && 'publish' === $post->post_status && $unedited ) {
		return 'hello-world';
	}
	if ( 'wp_navigation' === $post->post_type && preg_match( '/^navigation(-[0-9]+)?$/', $post->post_name ) && '<!-- wp:page-list /-->' === trim( $post->post_content ) ) {
		return 'core-navigation';
	}
	return '';
}

/**
 * Runs $visit on every block of a parsed tree, innermost first, and returns the tree with
 * what $visit returned in place of each block.
 */
function walk_blocks( array $blocks, callable $visit ) {
	foreach ( $blocks as $index => $block ) {
		if ( ! empty( $block['innerBlocks'] ) ) {
			$block['innerBlocks'] = walk_blocks( $block['innerBlocks'], $visit );
		}
		$blocks[ $index ] = $visit( $block );
	}
	return $blocks;
}

/**
 * Passes every id a block names to a callback and puts back what it returns.
 *
 * $attachment( int $id ) is called for each attachment id: in the attribute
 * ATTACHMENT_ID_ATTRIBUTES gives for the block, in core/gallery's ids, in any block's
 * background image (style.background.backgroundImage.id), in a wp-image-<id> class in the
 * saved HTML, and in a data-id attribute in core/gallery's HTML. It returns the id to store.
 *
 * $post( int $id, string $kind ) is called for each id of another post: a core/block ref
 * (kind wp_block), a core/navigation ref (kind wp_navigation), and the id of a
 * core/navigation-link or core/navigation-submenu whose kind is post-type (kind link) or
 * taxonomy (kind term). It returns the id to store, or null to remove the attribute.
 */
function map_block_ids( array $block, callable $attachment, callable $post ) {
	$name  = isset( $block['blockName'] ) ? (string) $block['blockName'] : '';
	$attrs = isset( $block['attrs'] ) && is_array( $block['attrs'] ) ? $block['attrs'] : array();

	// An id the callback gives back unchanged is left as it was written, "12" or 12.
	$mapped = function ( $value ) use ( $attachment ) {
		if ( ! is_numeric( $value ) || (int) $value <= 0 ) {
			return $value;
		}
		$new = $attachment( (int) $value );
		return $new === (int) $value ? $value : $new;
	};

	$id_attributes = ATTACHMENT_ID_ATTRIBUTES;
	if ( isset( $id_attributes[ $name ], $attrs[ $id_attributes[ $name ] ] ) ) {
		$attrs[ $id_attributes[ $name ] ] = $mapped( $attrs[ $id_attributes[ $name ] ] );
	}

	if ( 'core/gallery' === $name && isset( $attrs['ids'] ) && is_array( $attrs['ids'] ) ) {
		foreach ( $attrs['ids'] as $i => $id ) {
			$attrs['ids'][ $i ] = $mapped( $id );
		}
	}

	if ( isset( $attrs['style']['background']['backgroundImage']['id'] ) ) {
		$attrs['style']['background']['backgroundImage']['id'] = $mapped( $attrs['style']['background']['backgroundImage']['id'] );
	}

	$post_ref = null;
	if ( 'core/block' === $name || 'core/navigation' === $name ) {
		$post_ref = array( 'ref', 'core/block' === $name ? 'wp_block' : 'wp_navigation' );
	} elseif ( ( 'core/navigation-link' === $name || 'core/navigation-submenu' === $name ) && isset( $attrs['kind'] ) ) {
		if ( 'post-type' === $attrs['kind'] ) {
			$post_ref = array( 'id', 'link' );
		} elseif ( 'taxonomy' === $attrs['kind'] ) {
			$post_ref = array( 'id', 'term' );
		}
	}
	if ( null !== $post_ref && isset( $attrs[ $post_ref[0] ] ) && is_numeric( $attrs[ $post_ref[0] ] ) && (int) $attrs[ $post_ref[0] ] > 0 ) {
		$new = $post( (int) $attrs[ $post_ref[0] ], $post_ref[1] );
		if ( null === $new ) {
			unset( $attrs[ $post_ref[0] ] );
		} elseif ( $new !== (int) $attrs[ $post_ref[0] ] ) {
			$attrs[ $post_ref[0] ] = $new;
		}
	}

	$block['attrs'] = $attrs;

	$html = function ( $chunk ) use ( $name, $attachment ) {
		$chunk = preg_replace_callback(
			'/\bwp-image-([0-9]+)\b/',
			function ( $m ) use ( $attachment ) {
				return 'wp-image-' . $attachment( (int) $m[1] );
			},
			$chunk
		);
		if ( 'core/gallery' === $name ) {
			$chunk = preg_replace_callback(
				'/\bdata-id="([0-9]+)"/',
				function ( $m ) use ( $attachment ) {
					return 'data-id="' . $attachment( (int) $m[1] ) . '"';
				},
				$chunk
			);
		}
		return $chunk;
	};
	$block = map_block_html( $block, $html );

	return $block;
}

/** Runs $map on a block's own HTML: innerHTML and the string parts of innerContent. */
function map_block_html( array $block, callable $map ) {
	if ( isset( $block['innerHTML'] ) && is_string( $block['innerHTML'] ) ) {
		$block['innerHTML'] = $map( $block['innerHTML'] );
	}
	if ( isset( $block['innerContent'] ) && is_array( $block['innerContent'] ) ) {
		foreach ( $block['innerContent'] as $i => $chunk ) {
			if ( is_string( $chunk ) ) {
				$block['innerContent'][ $i ] = $map( $chunk );
			}
		}
	}
	return $block;
}

/** Runs $map on every string in a block's attributes, at any depth. */
function map_attribute_strings( $value, callable $map ) {
	if ( is_string( $value ) ) {
		return $map( $value );
	}
	if ( is_array( $value ) ) {
		foreach ( $value as $key => $item ) {
			$value[ $key ] = map_attribute_strings( $item, $map );
		}
	}
	return $value;
}

/**
 * Collects the ids a piece of block markup names: array( 'attachments' => int[], 'posts' =>
 * array( id => kind ), 'terms' => int[] ). Reads only.
 */
function collect_ids( $content ) {
	$found = array(
		'attachments' => array(),
		'posts'       => array(),
		'terms'       => array(),
	);
	walk_blocks(
		parse_blocks( $content ),
		function ( $block ) use ( &$found ) {
			return map_block_ids(
				$block,
				function ( $id ) use ( &$found ) {
					$found['attachments'][ $id ] = $id;
					return $id;
				},
				function ( $id, $kind ) use ( &$found ) {
					if ( 'term' === $kind ) {
						$found['terms'][ $id ] = $id;
					} else {
						$found['posts'][ $id ] = $kind;
					}
					return $id;
				}
			);
		}
	);
	$found['attachments'] = array_values( $found['attachments'] );
	$found['terms']       = array_values( $found['terms'] );
	return $found;
}

/** The names of the blocks in a piece of markup, with how often each is used. */
function block_names( $content ) {
	$names = array();
	walk_blocks(
		parse_blocks( $content ),
		function ( $block ) use ( &$names ) {
			if ( ! empty( $block['blockName'] ) ) {
				$names[ $block['blockName'] ] = isset( $names[ $block['blockName'] ] ) ? $names[ $block['blockName'] ] + 1 : 1;
			}
			return $block;
		}
	);
	return $names;
}

/** The same URL with http and https, so content written under either is found. */
function scheme_variants( $url ) {
	$url = untrailingslashit( $url );
	if ( 0 === strpos( $url, 'https://' ) ) {
		return array( $url, 'http://' . substr( $url, 8 ) );
	}
	if ( 0 === strpos( $url, 'http://' ) ) {
		return array( $url, 'https://' . substr( $url, 7 ) );
	}
	return array( $url );
}

/**
 * Finds every URL in $content that starts with one of $bases (each followed by a slash) and
 * returns the part after the base, for each one: array( url => path ). Reads only.
 */
function urls_under( $content, array $bases ) {
	$found = array();
	foreach ( $bases as $base ) {
		if ( ! preg_match_all( '#' . preg_quote( $base, '#' ) . '/([^"\'\s<>()\\\\?\#&]+)#', $content, $matches, PREG_SET_ORDER ) ) {
			continue;
		}
		foreach ( $matches as $m ) {
			$found[ $m[0] ] = $m[1];
		}
	}
	return $found;
}

/** A plugin's slug from its file: akismet/akismet.php is akismet, hello.php is hello. */
function plugin_slug( $file ) {
	return false !== strpos( $file, '/' ) ? dirname( $file ) : basename( $file, '.php' );
}

/** The first administrator's id, or 0. WP-CLI runs with no user. */
function first_administrator() {
	$admins = get_users(
		array(
			'role'    => 'administrator',
			'number'  => 1,
			'orderby' => 'ID',
			'fields'  => 'ID',
		)
	);
	return $admins ? (int) $admins[0] : 0;
}

function read_json( $file ) {
	if ( ! is_readable( $file ) ) {
		return null;
	}
	$data = json_decode( (string) file_get_contents( $file ), true );
	return is_array( $data ) ? $data : null;
}

function write_json( $file, $data ) {
	return false !== file_put_contents( $file, wp_json_encode( $data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) . "\n" );
}

/** Text for one line of output: no line breaks, and quoted when it holds a space. */
function show( $text ) {
	$text = preg_replace( '/\s+/', ' ', (string) $text );
	return ( '' === $text || false !== strpos( $text, ' ' ) ) ? '"' . str_replace( '"', '\"', $text ) . '"' : $text;
}

/**
 * Thrown to stop with a reason. The script catches it and prints the failure sentinel.
 */
class Stop extends \Exception {
	public $reason;

	public function __construct( $reason, $message = '' ) {
		parent::__construct( $message );
		$this->reason = $reason;
	}
}
