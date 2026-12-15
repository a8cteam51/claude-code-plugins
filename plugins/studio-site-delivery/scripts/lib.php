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

const FORMAT = 2;

// Meta on the target. A post, attachment, term, comment or user that carries META_PACK was
// made by that pack, and META_SOURCE holds its id on the source.
const META_PACK   = '_studio_site_delivery_pack';
const META_SOURCE = '_studio_site_delivery_source_id';
// On a post: the sha256 of the content the delivery wrote. On an attachment: 1. A post or
// attachment of the pack without it was left half made by a run that stopped.
const META_DONE = '_studio_site_delivery_done';

// Post types that are not content: caches, requests and history, menus of the classic menu
// screen, and what the Site Editor stores, which goes to the theme's files first
// (fold-site-editor.sh), not to the target's database.
const REFUSED_TYPES = array( 'attachment', 'revision', 'nav_menu_item', 'customize_changeset', 'oembed_cache', 'user_request', 'wp_template', 'wp_template_part', 'wp_global_styles', 'wp_font_family', 'wp_font_face' );

// Taxonomies that belong to the Site Editor, the classic menu screen or links, not to content.
const REFUSED_TAXONOMIES = array( 'wp_theme', 'wp_template_part_area', 'nav_menu', 'link_category' );

// Post meta that is not carried: locks, history, caches, and what a field of the pack carries.
const SKIPPED_META      = array( '_edit_lock', '_edit_last', '_wp_old_slug', '_wp_old_date', '_wp_desired_post_slug', '_encloseme', '_pingme', '_wp_page_template', '_thumbnail_id', META_PACK, META_SOURCE, META_DONE );
const SKIPPED_META_LIKE = array( '_wp_trash_meta_', '_oembed_' );

// The values on the Settings screens that are carried as they are. The pages, the logo, the
// icon, the sticky posts and the default category are carried by id, apart from these.
const VALUE_SETTINGS = array(
	// General.
	'blogname',
	'blogdescription',
	'timezone_string',
	'gmt_offset',
	'date_format',
	'time_format',
	'start_of_week',
	// Reading. show_on_front is carried with the pages it names.
	'posts_per_page',
	'posts_per_rss',
	'rss_use_excerpt',
	// Discussion.
	'default_pingback_flag',
	'default_ping_status',
	'default_comment_status',
	'require_name_email',
	'comment_registration',
	'close_comments_for_old_posts',
	'close_comments_days_old',
	'show_comments_cookies_opt_in',
	'thread_comments',
	'thread_comments_depth',
	'page_comments',
	'comments_per_page',
	'default_comments_page',
	'comment_order',
	'comments_notify',
	'moderation_notify',
	'comment_moderation',
	'comment_previously_approved',
	'comment_max_links',
	'moderation_keys',
	'disallowed_keys',
	'show_avatars',
	'avatar_rating',
	'avatar_default',
	// Permalinks.
	'permalink_structure',
	'category_base',
	'tag_base',
);

/** Whether a post or term meta key is carried. */
function carried_meta( $key ) {
	if ( in_array( $key, SKIPPED_META, true ) ) {
		return false;
	}
	foreach ( SKIPPED_META_LIKE as $prefix ) {
		if ( 0 === strpos( $key, $prefix ) ) {
			return false;
		}
	}
	return true;
}

/**
 * A meta value of the pack as WordPress stores it: a serialized value is read back into the
 * array or scalar it was, never into an object, so a pack cannot make PHP build one.
 */
function meta_value( $raw ) {
	if ( ! is_serialized( $raw ) ) {
		return $raw;
	}
	$value = @unserialize( trim( $raw ), array( 'allowed_classes' => false ) ); // phpcs:ignore WordPress.PHP.NoSilencedErrors, WordPress.PHP.DiscouragedPHPFunctions
	return ( false === $value && 'b:0;' !== trim( $raw ) ) ? $raw : $value;
}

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
	// WordPress.com starts a site with starter posts of its own (an About page among them), marked
	// by its Headstart importer. Unedited, they are its sample content, as Sample Page is core's.
	if ( in_array( $post->post_type, array( 'post', 'page' ), true ) && 'publish' === $post->post_status && $unedited && '' !== (string) get_post_meta( $post->ID, '_headstart_post', true ) ) {
		return 'wpcom-starter';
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
 * $post( int $id, string $kind ) is called for each id of another post or of a term: a
 * core/block ref (kind wp_block), a core/navigation ref (kind wp_navigation), the id of a
 * core/navigation-link or core/navigation-submenu whose kind is post-type (kind link) or
 * taxonomy (kind term), the posts core/query leaves out or takes the children of (kind link),
 * the terms core/query filters by (kind term), and core/latest-posts's categories (kind term).
 * It returns the id to store, or null to remove the reference.
 *
 * $user( int $id ) is called for each user id: core/query's author and core/latest-posts's
 * selectedAuthor. It returns the id to store, or null to remove it. Without $user, user ids
 * are left as they are.
 */
function map_block_ids( array $block, callable $attachment, callable $post, $user = null ) {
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

	// A list of ids, each passed to $map; the ones it gives null for are left out.
	$map_list = function ( $ids, callable $map ) {
		$out = array();
		foreach ( $ids as $id ) {
			if ( ! is_numeric( $id ) || (int) $id <= 0 ) {
				$out[] = $id;
				continue;
			}
			$new = $map( (int) $id );
			if ( null !== $new ) {
				$out[] = $new === (int) $id ? $id : $new;
			}
		}
		return $out;
	};
	$as_term = function ( $id ) use ( $post ) {
		return $post( $id, 'term' );
	};
	$as_post = function ( $id ) use ( $post ) {
		return $post( $id, 'link' );
	};

	if ( 'core/query' === $name && isset( $attrs['query'] ) && is_array( $attrs['query'] ) ) {
		$query = $attrs['query'];
		// taxQuery is { taxonomy: [ ids ] }, or { include: { taxonomy: [ ids ] }, exclude: { ... } }.
		if ( isset( $query['taxQuery'] ) && is_array( $query['taxQuery'] ) ) {
			foreach ( $query['taxQuery'] as $key => $value ) {
				if ( ! is_array( $value ) ) {
					continue;
				}
				if ( in_array( $key, array( 'include', 'exclude' ), true ) ) {
					foreach ( $value as $taxonomy => $ids ) {
						if ( is_array( $ids ) ) {
							$query['taxQuery'][ $key ][ $taxonomy ] = $map_list( $ids, $as_term );
						}
					}
				} else {
					$query['taxQuery'][ $key ] = $map_list( $value, $as_term );
				}
			}
		}
		foreach ( array( 'exclude', 'parents' ) as $key ) {
			if ( isset( $query[ $key ] ) && is_array( $query[ $key ] ) ) {
				$query[ $key ] = $map_list( $query[ $key ], $as_post );
			}
		}
		// author is "1,2", a number, or an empty string.
		if ( null !== $user && isset( $query['author'] ) && '' !== $query['author'] && ( is_int( $query['author'] ) || is_string( $query['author'] ) ) ) {
			$was     = $query['author'];
			$authors = implode( ',', $map_list( array_map( 'trim', explode( ',', (string) $was ) ), $user ) );
			if ( $authors !== (string) $was ) {
				$query['author'] = is_int( $was ) && is_numeric( $authors ) ? (int) $authors : $authors;
			}
		}
		$attrs['query'] = $query;
	}

	if ( 'core/latest-posts' === $name ) {
		if ( isset( $attrs['categories'] ) && is_array( $attrs['categories'] ) ) {
			$categories = array();
			foreach ( $attrs['categories'] as $category ) {
				if ( is_array( $category ) && isset( $category['id'] ) && is_numeric( $category['id'] ) ) {
					$new = $as_term( (int) $category['id'] );
					if ( null === $new ) {
						continue;
					}
					$category['id'] = $new;
				}
				$categories[] = $category;
			}
			$attrs['categories'] = $categories;
		}
		if ( null !== $user && isset( $attrs['selectedAuthor'] ) && is_numeric( $attrs['selectedAuthor'] ) && (int) $attrs['selectedAuthor'] > 0 ) {
			$new = $user( (int) $attrs['selectedAuthor'] );
			if ( null === $new ) {
				unset( $attrs['selectedAuthor'] );
			} else {
				$attrs['selectedAuthor'] = $new;
			}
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
 * array( id => kind ), 'terms' => int[], 'users' => int[] ). Reads only.
 */
function collect_ids( $content ) {
	$found = array(
		'attachments' => array(),
		'posts'       => array(),
		'terms'       => array(),
		'users'       => array(),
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
					} elseif ( ! isset( $found['posts'][ $id ] ) || 'link' === $found['posts'][ $id ] ) {
						$found['posts'][ $id ] = $kind;
					}
					return $id;
				},
				function ( $id ) use ( &$found ) {
					$found['users'][ $id ] = $id;
					return $id;
				}
			);
		}
	);
	$found['attachments'] = array_values( $found['attachments'] );
	$found['terms']       = array_values( $found['terms'] );
	$found['users']       = array_values( $found['users'] );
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
