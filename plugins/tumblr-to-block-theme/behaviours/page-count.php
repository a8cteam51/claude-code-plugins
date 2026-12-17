<?php
/**
 * Says "Page 1 of 2" in place of the page numbers, where their block has the style "Page count".
 *
 * For the list that the page is about, not for a query of its own. Core prints nothing for a list of one page, and
 * neither does this.
 *
 * @param string   $html     The rendered page numbers.
 * @param array    $block    The parsed block.
 * @param WP_Block $instance The block instance.
 * @return string The page numbers, or the count.
 */
function __PREFIX___page_count( $html, $block, $instance ) {
	$query   = $instance->context['query'] ?? array();
	$classes = explode( ' ', $block['attrs']['className'] ?? '' );

	if ( ! $html || empty( $query['inherit'] ) || ! in_array( 'is-style-page-count', $classes, true ) ) {
		return $html;
	}

	$total = (int) $GLOBALS['wp_query']->max_num_pages;
	$limit = (int) ( $query['pages'] ?? 0 );
	$count = sprintf(
		/* translators: 1: the number of this page, 2: how many pages there are. */
		__( 'Page %1$s of %2$s', '__SLUG__' ),
		number_format_i18n( max( 1, (int) get_query_var( 'paged' ) ) ),
		number_format_i18n( $limit ? min( $total, $limit ) : $total )
	);

	return substr( $html, 0, strpos( $html, '>' ) + 1 ) . esc_html( $count ) . '</div>';
}
add_filter( 'render_block_core/query-pagination-numbers', '__PREFIX___page_count', 10, 3 );
