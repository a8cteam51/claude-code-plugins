/**
 * Crops every row of a gallery to its shortest photo, as Tumblr does with a photoset. Without this script the
 * gallery is core's, where the tallest photo of a row sets the height.
 */
const ratio = ( { width, height } ) => width / height;

// WordPress prints the size of an uploaded photo. Another one is measured once it is there.
const sizeOf = ( image ) => ( {
	width: Number( image.getAttribute( 'width' ) ) || image.naturalWidth,
	height: Number( image.getAttribute( 'height' ) ) || image.naturalHeight,
} );

const crop = ( gallery ) => {
	const rows = Map.groupBy( gallery.querySelectorAll( ':scope > .wp-block-image' ), ( tile ) => tile.offsetTop );

	for ( const tiles of rows.values() ) {
		const widest = Math.max( ...tiles.map( ( tile ) => ratio( sizeOf( tile.querySelector( 'img' ) ) ) ).filter( Number.isFinite ) );

		if ( widest > 0 && widest < Infinity ) {
			tiles.forEach( ( tile ) => ( tile.style.aspectRatio = widest ) );
		}
	}
};

// A narrower screen has other rows, and a load-more button brings new galleries.
const sizes = new ResizeObserver( ( entries ) => requestAnimationFrame( () => entries.forEach( ( { target } ) => crop( target ) ) ) );
const seen = new WeakSet();
const watch = () => {
	for ( const gallery of document.querySelectorAll( '.wp-block-post-content.is-style-photosets .wp-block-gallery.is-cropped' ) ) {
		if ( ! seen.has( gallery ) ) {
			seen.add( gallery );
			sizes.observe( gallery );
			gallery.addEventListener( 'load', () => crop( gallery ), true );
		}
	}
};

watch();
for ( const posts of document.querySelectorAll( '.wp-block-post-template' ) ) {
	new MutationObserver( watch ).observe( posts, { childList: true } );
}
