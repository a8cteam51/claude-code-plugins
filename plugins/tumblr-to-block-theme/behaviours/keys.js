/**
 * J goes to the next post and K to the one before. Without this script the page scrolls as any other.
 */
const query = document.querySelector( '.wp-block-query.is-style-keys' );

document.addEventListener( 'keydown', ( event ) => {
	const step = { j: 1, k: -1 }[ event.key.toLowerCase() ];
	if ( ! query || ! step || event.ctrlKey || event.metaKey || event.altKey || event.target.closest( 'input, textarea, select, [contenteditable], [role="dialog"]' ) ) {
		return;
	}
	const posts = [ ...query.querySelectorAll( '.wp-block-post' ) ];
	const current = posts.indexOf( document.activeElement.closest( '.wp-block-post' ) );
	// With no post in focus, the first one at or below the top of the window is next.
	const below = posts.findIndex( ( post ) => post.getBoundingClientRect().top >= 0 );
	const next = below < 0 ? posts.length : below;
	const post = posts[ current >= 0 ? current + step : next + Math.min( 0, step ) ];
	if ( post ) {
		post.tabIndex = -1;
		post.focus( { preventScroll: true } );
		post.scrollIntoView( { behavior: matchMedia( '(prefers-reduced-motion: reduce)' ).matches ? 'auto' : 'smooth' } );
	}
} );
