/**
 * Closes up the rows of a grid whose posts differ in height. Without this script it is a plain grid.
 */
const pack = ( post ) => {
	const gap = parseFloat( getComputedStyle( post.parentElement ).columnGap ) || 0;
	post.style.gridRowEnd = `span ${ Math.ceil( post.getBoundingClientRect().height + gap ) }`;
};

for ( const grid of document.querySelectorAll( '.wp-block-post-template.is-style-masonry' ) ) {
	const sizes = new ResizeObserver( ( entries ) => entries.forEach( ( { target } ) => pack( target ) ) );
	const watch = () => [ ...grid.children ].forEach( ( post ) => sizes.observe( post ) );

	grid.classList.add( 'is-packed' );
	watch();
	new MutationObserver( watch ).observe( grid, { childList: true } );
}
