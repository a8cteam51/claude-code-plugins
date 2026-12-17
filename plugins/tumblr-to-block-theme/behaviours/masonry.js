/**
 * Closes up the rows of a grid whose posts differ in height: each post goes, in its order, to the column
 * that is shortest so far. Without this script it is a plain grid.
 */
const pack = ( grid ) => {
	const posts = [ ...grid.children ];

	posts.forEach( ( post ) => ( post.style.gridArea = '' ) );

	const { columnGap, gridTemplateColumns } = getComputedStyle( grid );
	const gap = parseFloat( columnGap ) || 0;
	const filled = gridTemplateColumns.split( ' ' ).map( () => 0 );
	const measured = posts.map( ( post ) => ( {
		post,
		rows: Math.ceil( post.getBoundingClientRect().height + gap ),
		span: Math.min( filled.length, Number( getComputedStyle( post ).gridColumnStart.match( /span (\d+)/ )?.[ 1 ] ?? 1 ) ),
	} ) );

	for ( const { post, rows, span } of measured ) {
		const tops = filled.slice( span - 1 ).map( ( _, column ) => Math.max( ...filled.slice( column, column + span ) ) );
		const top = Math.min( ...tops );
		const column = tops.indexOf( top );

		post.style.gridArea = `${ top + 1 } / ${ column + 1 } / span ${ rows } / span ${ span }`;
		filled.fill( top + rows, column, column + span );
	}
};

for ( const grid of document.querySelectorAll( '.wp-block-post-template.is-style-masonry' ) ) {
	const sizes = new ResizeObserver( () => pack( grid ) );
	const watch = () => [ grid, ...grid.children ].forEach( ( element ) => sizes.observe( element ) );

	grid.classList.add( 'is-packed' );
	watch();
	new MutationObserver( watch ).observe( grid, { childList: true } );
}
