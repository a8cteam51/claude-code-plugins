/**
 * Says "Page 1 of 2" in place of the page numbers, where their block has the style "Page count".
 *
 * Core prints nothing for a list of one page, and neither does this.
 *
 * @param string $html  The rendered page numbers.
 * @param array  $block The parsed block.
 * @return string The page numbers, or the count.
 */
function __PREFIX___page_count( $html, $block ) {
	if ( ! $html || ! in_array( 'is-style-page-count', explode( ' ', $block['attrs']['className'] ?? '' ), true ) ) {
		return $html;
	}

	$count = sprintf(
		/* translators: 1: the number of this page, 2: how many pages there are. */
		__( 'Page %1$s of %2$s', '__SLUG__' ),
		number_format_i18n( max( 1, (int) get_query_var( 'paged' ) ) ),
		number_format_i18n( $GLOBALS['wp_query']->max_num_pages )
	);

	return substr( $html, 0, strpos( $html, '>' ) + 1 ) . esc_html( $count ) . '</div>';
}
add_filter( 'render_block_core/query-pagination-numbers', '__PREFIX___page_count', 10, 2 );
