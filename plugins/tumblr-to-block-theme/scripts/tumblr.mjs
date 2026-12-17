#!/usr/bin/env node
/**
 * Tumblr theme HTML in, a starting point for a block theme out.
 *
 *   tumblr.mjs prepare <theme.html> --name "<Theme name>" --out <dir> [--background #fff] [--title-color #222] [--accent #0c7db7] [--css '<rules>']
 *   tumblr.mjs sidebar --out <dir> left|right [--width 300px] [--gap 40px] [--band] [--edge [--inset 40px]] [--at middle|bottom] [--static] [--only single]
 *   tumblr.mjs add     --out <dir> masonry|photosets|keys|page-count
 *   tumblr.mjs add     --out <dir> <new-name> --block core/group [--label "Snow"] [--style]
 *   tumblr.mjs crop    <picture> --out <dir> --box <left>,<top>,<width>,<height> --to <name>.png
 *   tumblr.mjs serve   --out <dir> [--port 9480] [--plugins jetpack,blocks/modal]
 *   tumblr.mjs block   [--port 9480] '<!-- wp:name {…} /-->'
 *   tumblr.mjs measure --out <dir> [--view index] [--theme [--port 9480]] <selector>…
 *   tumblr.mjs check   --out <dir> [--port 9480] [--only index,single,…]
 *   tumblr.mjs try     --out <dir> [--port 9480] [--view single] [--width 390] [--with-plugins] click:<selector> type:<text> key:Escape drag:<selector>:80,40 …
 *
 * prepare renders the Tumblr theme with the sample posts into <out>/original/, writes what the
 * theme holds to <out>/facts.json, and copies the starter theme to <out>/<slug>/ with the fonts.
 * The render runs the theme's own scripts; --static leaves them out. --css adds rules to the render alone.
 * It also takes pictures of the original, writes what it measures there into the new theme's theme.json and
 * styles/blocks/post.json, and lists the theme's own tags with their blocks in <out>/tags.md.
 * sidebar rewrites the starter's templates to a sidebar beside the posts: the header part goes in it, or
 * with --band stays on top, across the page, and a new sidebar part goes in it. With --edge the sidebar stands
 * at the edge of the window, not beside a centred column, and --inset is the space left there. --at stands what it
 * holds in the middle or at the bottom of the window. With --static it scrolls away with the page. --only
 * names the templates that get it.
 * add copies a behaviour into the theme, as a script or a filter and a block style of its block. A new name with --block gets an
 * empty script and an empty rule, wired in the same way. With --style it gets the rule alone.
 * crop cuts one piece out of a picture, such as an icon out of a sprite, into the theme's assets/images/.
 * serve runs the theme in WordPress Playground with the same sample posts, and the plugins that prepare found a use
 * for, switched off. --plugins adds others: a slug is one of WordPress.org, blocks/<slug> one of the Special Projects
 * blocks, owner/repo the latest release of a GitHub plugin.
 * block prints a block as the editor of the running site saves it, for a block whose HTML is hard to write by hand.
 * measure prints the boxes and type of the original's elements or, with --theme, of the block theme's.
 * check compares the two in Chrome and validates every template, part and pattern in the block editor, then switches
 * the plugins on, looks once more, and switches them off. It copies pictures that the theme names from <out>/images/.
 * try does what a visitor does, step by step: click, hover, key, drag (drag:<selector>@<left>,<top>:<x>,<y> takes hold of it
 * at that spot), scroll, wait, read, count and shot. It ends with a picture of the screen. --with-plugins
 * switches the installed plugins on meanwhile.
 *
 * How a tag or a block resolves follows Automattic/tumblr-theme-garden.
 */
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const ROOT = join( dirname( fileURLToPath( import.meta.url ) ), '..' );
const PLAYGROUND = '@wp-playground/cli@3.1.71';
const BROWSER_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

// The views of a Tumblr theme, and the address of each in the WordPress site serve makes.
// Tumblr has no page for an address that does not exist: notfound has no original.
const VIEWS = {
	index: '/',
	single: '/?name=a-sample-text-post',
	photo: '/?name=a-sample-photo',
	page: '/?pagename=about',
	tag: '/?tag=sample',
	search: '/?s=sample',
	empty: '/?s=nothingmatchesthis',
	notfound: '/?pagename=there-is-no-such-page',
};
const LISTINGS = [ 'index', 'tag', 'search' ];
const POSTS_PER_PAGE = 8;

const { values: flags, positionals } = parseArgs( {
	allowPositionals: true,
	options: { name: { type: 'string' }, box: { type: 'string' }, to: { type: 'string' }, style: { type: 'boolean' }, 'with-plugins': { type: 'boolean' }, at: { type: 'string' }, inset: { type: 'string' }, out: { type: 'string' }, port: { type: 'string', default: '9480' }, only: { type: 'string' }, view: { type: 'string', default: 'index' },
		background: { type: 'string', default: '#ffffff' }, 'title-color': { type: 'string', default: '#222222' }, accent: { type: 'string', default: '#0c7db7' }, css: { type: 'string', default: '' }, theme: { type: 'boolean' }, width: { type: 'string', default: '300px' }, gap: { type: 'string', default: '40px' }, band: { type: 'boolean' }, edge: { type: 'boolean' }, static: { type: 'boolean' }, plugins: { type: 'string', default: '' }, block: { type: 'string' }, label: { type: 'string' }, help: { type: 'boolean' } },
} );
const [ command, ...inputs ] = positionals;
const [ input ] = inputs;

// A reader such as head closes the pipe early: that is no error.
process.stdout.on( 'error', ( error ) => process.exit( error.code === 'EPIPE' ? 0 : 1 ) );

function fail( message ) {
	console.error( `TUMBLR_FAIL ${ message }` );
	process.exit( 1 );
}

const escape = ( text ) => String( text ).replace( /&/g, '&amp;' ).replace( /</g, '&lt;' ).replace( />/g, '&gt;' ).replace( /"/g, '&quot;' );
const unescape = ( text ) => text.replace( /&quot;/g, '"' ).replace( /&#0?39;/g, "'" ).replace( /&lt;/g, '<' ).replace( /&gt;/g, '>' ).replace( /&amp;/g, '&' );

/* ---------------------------------------------------------------- the Tumblr theme language */

const TOKEN = /\{(\/?block:[a-z0-9]+(?: [^{}\n]*)?|(?:RGB|JSPlaintext|JS|Plaintext|URLEncoded)?(?:color|font|text|image|select|if|lang):[^{}\n;]+|[a-z0-9][a-z0-9-]*(?: [a-z]+="[^"{}]*")*)\}/gi;
const MODIFIER = /^(RGB|JSPlaintext|JS|Plaintext|URLEncoded)(?=[A-Z]|(?:color|font|text|image|select|lang):)/;
const FORMATS = [ 'text', 'photo', 'panorama', 'photoset', 'quote', 'link', 'chat', 'audio', 'video', 'answer' ];

// Tumblr features WordPress has no counterpart for. Their markup is left out, and facts.json lists them.
const DROPPED = /reblog|^(no)?likes?|liked|follow|submi|ask|answer|highlight|related|contentsource|source(logo|url|title)|logo(width|height)|blacklogo|playcount|livephoto|supply|showads|newcta|nuoptica|^actions$|mobileapp|posttypographystyles|newpoststyles|daypag|replies|panorama|npf|featuredtags|twitter|groupmember|isoriginalentry|isdeactivated|hasnopermalink|^blogs$|username|embedurl|postnotesurl|question|positions|^(camera|aperture|exposure|focallength)$/;

/** Parses a theme into a tree. A block that opens twice in a row is closed by the second, as themes in the wild rely on. */
function parse( source, notes ) {
	const root = { name: '', children: [] };
	const stack = [ root ];
	let position = 0;
	for ( const match of source.matchAll( TOKEN ) ) {
		const token = match[ 1 ];
		stack.at( -1 ).children.push( source.slice( position, match.index ) );
		position = match.index + match[ 0 ].length;
		const block = token.match( /^(\/?)block:([a-z0-9]+)(.*)$/i );
		if ( ! block ) {
			stack.at( -1 ).children.push( { tag: token, raw: match[ 0 ] } );
			continue;
		}
		const name = block[ 2 ].toLowerCase();
		if ( block[ 1 ] ) {
			const open = stack.findLastIndex( ( node ) => node.name === name );
			if ( open > 0 ) {
				if ( open !== stack.length - 1 ) {
					notes.add( `{/block:${ block[ 2 ] }} closes over ${ stack.slice( open + 1 ).map( ( node ) => node.name ).join( ', ' ) }` );
				}
				stack.length = open;
			} else {
				notes.add( `{/block:${ block[ 2 ] }} has no opener` );
			}
		} else if ( stack.at( -1 ).name === name ) {
			notes.add( `{block:${ block[ 2 ] }} opens twice: the second is read as its closer` );
			stack.pop();
		} else {
			const node = { name, attributes: block[ 3 ], children: [] };
			stack.at( -1 ).children.push( node );
			stack.push( node );
		}
	}
	stack.at( -1 ).children.push( source.slice( position ) );
	stack.slice( 1 ).forEach( ( node ) => notes.add( `{block:${ node.name }} is never closed` ) );
	return root;
}

/** The theme's options and their defaults, from its meta elements. */
function readOptions( source ) {
	const options = new Map();
	for ( const [ element ] of source.matchAll( /<meta\b[^>]*>/gi ) ) {
		const attribute = ( key ) => element.match( new RegExp( `\\b${ key }\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i' ) )?.slice( 1 ).find( ( value ) => value !== undefined );
		const name = attribute( 'name' );
		if ( ! /^(color|font|text|image|select|if):/i.test( name ?? '' ) ) {
			continue;
		}
		const key = optionKey( name );
		const value = unescape( attribute( 'content' ) ?? '' );
		if ( options.has( key ) ) {
			options.get( key ).choices.push( value );
		} else {
			options.set( key, { name, value, choices: [ value ] } );
		}
	}
	return options;
}
const optionKey = ( name ) => name.toLowerCase().replace( /[^a-z0-9:]/g, '' );

/** Whether {block:If…} or {block:IfNot…} holds for the options' defaults; null when no option has that name. */
function optionHolds( name, options ) {
	const find = ( rest ) => [ 'if', 'text', 'image', 'color', 'select', 'font' ].map( ( kind ) => options.get( `${ kind }:${ rest }` ) ).find( Boolean )
		?? ( rest.endsWith( 'image' ) ? options.get( `image:${ rest.slice( 0, -5 ) }` ) : undefined );
	const holds = ( option ) => option.value !== '' && option.value !== '0';
	const negated = name.startsWith( 'ifnot' ) && find( name.slice( 5 ) );
	if ( negated ) {
		return ! holds( negated );
	}
	const option = find( name.slice( 2 ) );
	return option ? holds( option ) : null;
}

/* ---------------------------------------------------------------- the sample posts as Tumblr data */

const sample = JSON.parse( readFileSync( join( ROOT, 'sample/posts.json' ), 'utf8' ) );
const media = ( file ) => `../sample/${ file }`;

function contentHtml( blocks = [] ) {
	return blocks.map( ( [ kind, value ] ) => {
		if ( kind === 'list' ) {
			return `<ul>${ value.map( ( item ) => `<li>${ item }</li>` ).join( '' ) }</ul>`;
		}
		return kind === 'quote' ? `<blockquote><p>${ value }</p></blockquote>` : `<${ kind }>${ value }</${ kind }>`;
	} ).join( '\n' );
}

function postData( post, index ) {
	const date = new Date( Date.now() - ( index + 1 ) * 864e5 );
	const part = ( options ) => date.toLocaleDateString( 'en-US', options );
	const two = ( number ) => String( number ).padStart( 2, '0' );
	const hour = date.getHours();
	const week = new Date( Date.UTC( date.getFullYear(), date.getMonth(), date.getDate() + 4 - ( date.getDay() || 7 ) ) );
	const dayOfYear = ( day ) => Math.round( ( day - Date.UTC( day.getUTCFullYear(), 0, 1 ) ) / 864e5 );
	const content = contentHtml( post.content );
	const images = post.images ?? [];
	const image = ( file ) => `<img src="${ media( file ) }" alt="Sample photo" style="width:100%">`;
	const photo = { photoalt: 'Sample photo', linkopentag: '', linkclosetag: '', linkurl: '' };
	return {
		index, type: post.type, images, lines: post.lines ?? [], tags: post.type === 'page' ? [] : sample.tags, isPage: post.type === 'page',
		title: post.title, posttitle: post.title, postsummary: post.title, tweetsummary: post.title, mailsummary: post.title, sharestring: post.title,
		body: content, description: content,
		// The other types have none: a theme with one caption block for all types relies on it.
		caption: [ 'photo', 'photoset', 'audio', 'video' ].includes( post.type ) ? content : '',
		excerpt: 'A sample excerpt.', posttype: post.type, posttypenoun: post.type.replace( /^./, ( first ) => first.toUpperCase() ), postid: String( 100 - index ),
		permalink: 'single.html', relativepermalink: 'single.html', shorturl: 'single.html', tagsasclasses: sample.tags.join( ' ' ),
		timeago: index >= 6 ? '1 week ago' : index ? `${ index + 1 } days ago` : '1 day ago', notecount: '2', notecountwithlabel: '2 notes', formattednotecount: '2 notes',
		dayofmonth: String( date.getDate() ), dayofmonthwithzero: two( date.getDate() ), dayofmonthsuffix: 'th', dayofweek: part( { weekday: 'long' } ),
		shortdayofweek: part( { weekday: 'short' } ), month: part( { month: 'long' } ), shortmonth: part( { month: 'short' } ), monthnumber: String( date.getMonth() + 1 ),
		monthnumberwithzero: two( date.getMonth() + 1 ), year: String( date.getFullYear() ), shortyear: String( date.getFullYear() ).slice( 2 ),
		ampm: hour < 12 ? 'am' : 'pm', capitalampm: hour < 12 ? 'AM' : 'PM', '12hour': String( hour % 12 || 12 ), '12hourwithzero': two( hour % 12 || 12 ),
		'24hour': String( hour ), '24hourwithzero': two( hour ), minutes: two( date.getMinutes() ), seconds: two( date.getSeconds() ), timestamp: String( Math.floor( date / 1000 ) ),
		dayofweeknumber: String( date.getDay() || 7 ), weekofyear: two( Math.floor( dayOfYear( week ) / 7 ) + 1 ),
		dayofyear: String( dayOfYear( new Date( Date.UTC( date.getFullYear(), date.getMonth(), date.getDate() ) ) ) ),
		beats: String( Math.floor( ( ( date.getTime() + 36e5 ) % 864e5 ) / 864e2 ) ).padStart( 3, '0' ),
		quote: post.quote, source: post.source, length: 'short', url: post.url, name: post.title, host: 'example.com', target: '',
		photo: images[ 0 ] && media( images[ 0 ] ), ...photo, photocount: String( images.length ), photosetlayout: String( images.length ),
		photoset: images.length > 1 && `<div class="photoset"><div class="photoset_row photoset_row_${ images.length }" style="display:flex;gap:10px">${ images.map( ( file ) => `<a href="#" class="photoset_photo" style="flex:1;min-width:0">${ image( file ) }</a>` ).join( '' ) }</div></div>`,
		// In a box that fits its contents, 100% alone is nothing. Tumblr's narrowest player is 250px.
		audio: '<audio controls style="width:100%;min-width:250px" src="../sample/audio.mp3"></audio>', rawaudiourl: '../sample/audio.mp3', externalaudiourl: '', albumarturl: '', trackname: 'Sample track', artist: 'Jane Doe', album: 'Sample album',
		video: `<video controls style="width:100%" src="../sample/video.mp4" poster="${ media( 'photo-1.jpg' ) }"></video>`,
		author: 'John Doe', postauthorname: 'John Doe', postauthortitle: sample.title, postblogname: sample.title, postauthorurl: 'index.html',
		postnotes: `<ol class="notes">${ sample.comments.map( ( comment ) => `<li class="note"><a href="#" class="avatar_frame"><img src="${ media( 'avatar.png' ) }" class="avatar" width="16" height="16" alt=""></a><span class="action"><b>${ comment.author }</b> says: ${ comment.text }</span><div class="clear"></div></li>` ).join( '' ) }</ol>`,
	};
}

const BLOG = {
	title: sample.title, description: sample.description, metadescription: sample.description, name: 'sampleblog', blogurl: 'https://example.com/', rss: '#', favicon: media( 'avatar.png' ),
	headerimage: '', backgroundcolor: flags.background, titlecolor: flags[ 'title-color' ], accentcolor: flags.accent, titlefont: 'Georgia', titlefontweight: 'bold', bodyfont: 'Helvetica Neue', avatarshape: 'circle',
	copyrightyears: String( new Date().getFullYear() ), currentpage: '1', totalpages: '2', nextpage: '#', previouspage: '#', previouspost: '#', nextpost: '#',
	searchresultcount: String( sample.posts.length ), tag: 'sample', urlsafetag: 'sample', tagurl: 'tag.html', tagurlchrono: 'tag.html', tagresultcount: String( sample.posts.length ),
	customcss: '', language: 'en', currentstate: '', externalstate: '', pinnedpostlabel: 'Pinned', asklabel: '', submitlabel: '', target: '',
};

/* ---------------------------------------------------------------- rendering */

function renderView( tree, view, options, seen ) {
	const hasPlayer = /"audioplayer/i.test( JSON.stringify( tree ) );
	const query = view === 'empty' ? 'nothingmatchesthis' : 'sample';
	const listing = LISTINGS.includes( view );
	const permalink = [ 'single', 'photo', 'page' ].includes( view );
	const posts = sample.posts.map( postData );
	const shown = {
		single: [ posts[ 0 ] ], photo: [ { ...posts.find( ( post ) => post.type === 'photo' ), index: 0 } ], page: [ postData( { ...sample.pages[ 0 ], type: 'page' }, 0 ) ], empty: [],
	}[ view ] ?? posts.slice( 0, POSTS_PER_PAGE );

	const CONDITIONS = {
		indexpage: ! permalink, homepage: view === 'index', permalinkpage: permalink, permalink, posttitle: permalink, postsummary: permalink,
		searchpage: [ 'search', 'empty' ].includes( view ), searchresults: view === 'search', nosearchresults: view === 'empty', noposts: view === 'empty',
		tagpage: view === 'tag', taggedpage: view === 'tag', daypage: false, pagination: listing, nextpage: listing, previouspage: false,
		permalinkpagination: permalink && view !== 'page', previouspost: permalink && view !== 'page', nextpost: view === 'photo', haspages: true,
		showtitle: true, hidetitle: false, showdescription: true, hidedescription: false, showavatar: true, hideavatar: false,
		showheaderimage: false, hideheaderimage: true, stretchheaderimage: false, nostretchheaderimage: true, hidefromsearchenabled: false,
		notreblog: true, haspermalink: true, hasavatar: true, isactive: true, highres: true, body: true, newdaydate: true, samedaydate: false,
		more: false, pinnedpostlabel: false, exif: false, camera: false, aperture: false, exposure: false, focallength: false, linkurl: false,
		externalaudio: false, albumart: false, thumbnail: false, hidden: false, options: false, notecount: true,
	};

	function condition( name, context ) {
		const post = context.post;
		if ( name === 'regular' || name === 'conversation' ) {
			name = name === 'regular' ? 'text' : 'chat';
		}
		if ( FORMATS.includes( name ) ) {
			( [ 'answer', 'panorama' ].includes( name ) ? seen.dropped : seen.formats ).add( name );
			return post && ( post.type === name || ( name === 'text' && post.isPage ) );
		}
		if ( name in CONDITIONS ) {
			return CONDITIONS[ name ];
		}
		const numbered = name.match( /^post(\d+)$/ );
		if ( numbered ) {
			return post?.index === numbered[ 1 ] - 1;
		}
		switch ( name ) {
			case 'odd': return post && post.index % 2 === 1;
			case 'even': return post && post.index % 2 === 0;
			case 'date': return post && ! post.isPage;
			case 'postnotes': return permalink && post && ! post.isPage;
			case 'hastags': return post && post.tags.length > 0;
			case 'title': case 'caption': case 'source': case 'host': case 'author': case 'excerpt':
			case 'trackname': case 'artist': case 'album': return Boolean( post?.[ name ] );
			case 'description': return Boolean( post ? post.description : sample.description );
			case 'label': return Boolean( context.label );
			case 'audioplayer': return post?.type === 'audio';
			// Tumblr shows the embed for what is hosted elsewhere. The sample is not.
			case 'audioembed': return post?.type === 'audio' && ! hasPlayer;
			case 'videothumbnail': case 'videothumbnails': return post?.type === 'video';
			case 'currentpage': return context.page === 1;
			case 'jumppage': return context.page > 1;
		}
		if ( /^(not)?(english|german|french|italian|turkish|spanish|russian|japanese|polish|portuguese(pt|br)|dutch|korean|chinese(simplified|traditional|hk)|indonesian|hindi)$/.test( name ) ) {
			return name.startsWith( 'not' ) !== name.endsWith( 'english' );
		}
		return null;
	}

	/** The contexts a looping block runs through; null for a block that does not loop. */
	function loop( name, context, attributes ) {
		const post = context.post;
		switch ( name ) {
			case 'posts': return shown.map( ( item ) => ( { post: item } ) );
			case 'tags': return ( post?.tags ?? [] ).map( ( tag ) => ( { ...context, tag, urlsafetag: tag } ) );
			case 'pages': return sample.pages.map( ( page ) => ( { ...context, label: page.title, url: 'page.html' } ) );
			case 'lines': return ( post?.lines ?? [] ).map( ( [ label, line ], index ) => ( { ...context, label: `${ label }:`, line, name: label, alt: index % 2 ? 'even' : 'odd', usernumber: String( index % 2 + 1 ) } ) );
			case 'photos': return ( post?.images ?? [] ).map( ( file ) => ( { ...context, photo: media( file ) } ) );
			case 'jumppagination': return Array.from( { length: Math.min( 2, attributes.match( /\d+/ )?.[ 0 ] ?? 5 ) }, ( _, index ) => ( { ...context, page: index + 1, pagenumber: String( index + 1 ), url: '#' } ) );
		}
		return null;
	}

	function value( token, raw, context ) {
		const modifier = token.match( MODIFIER )?.[ 1 ];
		const tag = modifier ? token.slice( modifier.length ) : token;
		let result;
		if ( /^lang:/i.test( tag ) ) {
			const words = { SearchResultCount: BLOG.searchresultcount, SearchQuery: query, CurrentPage: '1', TotalPages: '2', TagResultCount: BLOG.tagresultcount, TimeAgo: context.post?.timeago, NoteCount: '2', PostAuthorName: 'John Doe', Tag: context.tag ?? BLOG.tag };
			result = tag.slice( 5 ).replace( / \d$/, '' ).replace( new RegExp( `\\b(${ Object.keys( words ).join( '|' ) })\\b`, 'g' ), ( word ) => words[ word ] ?? word );
		} else if ( tag.includes( ':' ) ) {
			const option = options.get( optionKey( tag ) );
			// a{color:red} in minified CSS reads like an option. Only a declared one is.
			if ( ! option ) {
				return raw;
			}
			result = option.value;
		} else {
			const key = tag.split( ' ' )[ 0 ].toLowerCase();
			const post = context.post;
			if ( key === 'searchquery' || key === 'urlsafesearchquery' ) {
				result = query;
			} else if ( /^(post|groupmember)?(author)?portraiturl/.test( key ) ) {
				// Themes rely on the size they ask for. Many set none of their own.
				const size = key.match( /-(16|24|30|40|48|64|96|128)$/ )?.[ 1 ];
				result = media( size ? `avatar-${ size }x${ size }.png` : 'avatar.png' );
			} else if ( /^(photourl|thumbnail)/.test( key ) ) {
				result = context.photo ?? post?.photo ?? '';
			} else if ( /^videothumbnailurl/.test( key ) ) {
				result = media( 'photo-1.jpg' );
			} else if ( /^photowidth|^photoheight/.test( key ) ) {
				result = key.startsWith( 'photowidth' ) ? '1200' : '800';
			} else if ( /^(audioplayer|audioembed)/.test( key ) ) {
				result = post?.audio;
			} else if ( /^video(embed)?(-|$)/.test( key ) ) {
				result = post?.video;
			} else if ( /^(photoset|postnotes)(-|$)/.test( key ) ) {
				// Tumblr prints a post's notes on its own page only.
				result = key.startsWith( 'postnotes' ) && ! permalink ? '' : post?.[ key.split( '-' )[ 0 ] ];
			} else if ( /^headerimage/.test( key ) ) {
				result = '';
			} else {
				// A permalink page's head names its post outside {block:Posts}.
				result = context[ key ] ?? post?.[ key ] ?? BLOG[ key ] ?? ( permalink ? shown[ 0 ][ key ] : undefined );
			}
			if ( result === undefined ) {
				if ( DROPPED.test( key ) ) {
					seen.dropped.add( key );
				} else if ( ! post || ! ( key in post ) ) {
					seen.unknown.add( raw );
				}
				result = '';
			}
		}
		result = String( result || '' );
		switch ( modifier ) {
			case 'RGB': return ( result.replace( '#', '' ).replace( /^(.)(.)(.)$/, '$1$1$2$2$3$3' ).match( /../g ) ?? [] ).map( ( hex ) => parseInt( hex, 16 ) ).join( ', ' );
			case 'Plaintext': return escape( result.replace( /<[^>]*>/g, '' ) );
			case 'JS': return JSON.stringify( result );
			case 'JSPlaintext': return JSON.stringify( result.replace( /<[^>]*>/g, '' ) );
			case 'URLEncoded': return encodeURIComponent( result );
		}
		return result;
	}

	function render( node, context ) {
		return node.children.map( ( child ) => {
			if ( typeof child === 'string' ) {
				return child;
			}
			if ( child.tag ) {
				return value( child.tag, child.raw, context );
			}
			const contexts = loop( child.name, context, child.attributes );
			if ( contexts ) {
				return contexts.map( ( item ) => render( child, item ) ).join( '' );
			}
			let holds = child.name.startsWith( 'if' ) ? optionHolds( child.name, options ) : condition( child.name, context );
			if ( holds === null ) {
				( DROPPED.test( child.name ) ? seen.dropped : seen.unknown ).add( `block:${ child.name }${ child.name.startsWith( 'if' ) ? ' (the theme declares no option of this name)' : '' }` );
				holds = false;
			}
			return holds ? render( child, context ) : '';
		} ).join( '' );
	}
	return render( tree, {} );
}

/** Fetches, and tries again when the connection fails. An answer, whatever it says, is final. */
async function request( url ) {
	for ( let tries = 1; ; tries++ ) {
		try {
			return await fetch( url, { headers: { 'User-Agent': BROWSER_UA }, signal: AbortSignal.timeout( 20000 ) } );
		} catch ( error ) {
			if ( tries === 3 ) {
				throw error;
			}
			await sleep( 1000 * tries );
		}
	}
}

/* ---------------------------------------------------------------- prepare */

async function fetchText( url ) {
	const response = await request( url );
	if ( ! response.ok ) {
		throw new Error( `${ response.status }` );
	}
	return response.text();
}

/** Downloads the Latin files of a Google Fonts stylesheet, and returns theme.json fontFace entries by family. */
async function localFonts( url, directory, families, failed ) {
	const css = await fetchText( url );
	const subsets = [ ...css.matchAll( /(?:\/\*\s*([\w-]+)\s*\*\/\s*)?@font-face\s*\{([^}]*)\}/g ) ].filter( ( [ , subset ] ) => ! subset || subset === 'latin' );
	for ( const [ , , rule ] of subsets ) {
		const get = ( property ) => rule.match( new RegExp( `${ property }:\\s*([^;]+);` ) )?.[ 1 ].trim().replace( /^['"]|['"]$/g, '' );
		const family = get( 'font-family' );
		const face = { fontFamily: family, fontStyle: get( 'font-style' ) ?? 'normal', fontWeight: get( 'font-weight' ) ?? '400' };
		const file = `${ family }-${ face.fontWeight }-${ face.fontStyle }`.toLowerCase().replace( /[^a-z0-9]+/g, '-' ) + '.woff2';
		const source = rule.match( /url\(["']?([^"')]+)/ )[ 1 ];
		await download( source, join( directory, file ) ).then(
			() => ( families[ family ] ??= [] ).push( { ...face, src: [ `file:./assets/fonts/${ file }` ] } ),
			( error ) => failed.push( `${ source } (${ error.message })` )
		);
	}
}

/** The fonts a theme loads from elsewhere than Google. Adds them to the families, and returns where each came from. */
async function otherFonts( css, directory, families, failed ) {
	const sources = {};
	for ( const [ , rule ] of css.matchAll( /@font-face\s*\{([^}]*)\}/g ) ) {
		const get = ( property ) => rule.match( new RegExp( `${ property }\\s*:\\s*([^;}]+)` ) )?.[ 1 ].trim().replace( /^['"]|['"]$/g, '' );
		const family = get( 'font-family' );
		// WordPress cannot print a name that starts with a digit.
		const name = family?.replace( /^(?=\d)/, 'Font ' );
		const weight = ( get( 'font-weight' ) ?? '400' ).replace( 'normal', '400' ).replace( 'bold', '700' );
		const style = get( 'font-style' ) ?? 'normal';
		const urls = [ ...rule.matchAll( /url\(\s*["']?((?:data:|(?:https?:)?\/\/)[^"')]+)/g ) ].map( ( [ , url ] ) => url.replace( /^\/\//, 'https://' ) );
		const [ kind, url ] = [ 'woff2', 'woff', 'ttf', 'otf' ].map( ( type ) => [ type, urls.find( ( item ) => new RegExp( item.startsWith( 'data:' ) ? `^data:[^;,]*[/-]${ type }[;,]` : `\\.${ type }\\b`, 'i' ).test( item ) ) ] ).find( ( [ , found ] ) => found ) ?? [];
		// Every page of the theme holds the same rules.
		if ( families[ name ]?.some( ( face ) => face.fontWeight === weight && face.fontStyle === style ) ) {
			continue;
		}
		if ( ! family || ! url ) {
			failed.push( `${ family }: no web font file in ${ urls.join( ' ' ).slice( 0, 200 ) || 'its rule' }` );
			continue;
		}
		const face = { fontFamily: name, fontStyle: style, fontWeight: weight };
		const file = `${ family }-${ face.fontWeight }-${ face.fontStyle }`.toLowerCase().replace( /[^a-z0-9]+/g, '-' ) + `.${ kind }`;
		let source = url;
		try {
			// Font Awesome is free to use, and old copies of it on Tumblr's servers are often out of reach: its public release stands in.
			await download( url, join( directory, file ) ).catch( ( error ) => {
				if ( ! /^font ?awesome$/i.test( family ) ) {
					throw error;
				}
				source = FONT_AWESOME;
				return download( source, join( directory, file ) );
			} );
			( families[ name ] ??= [] ).push( { ...face, src: [ `file:./assets/fonts/${ file }` ] } );
			sources[ name ] = source.startsWith( 'data:' ) ? 'in the theme\'s stylesheet' : source.replace( /[?#].*/, '' );
		} catch ( error ) {
			failed.push( `${ url } (${ error.message })` );
		}
	}
	return sources;
}

const FONT_AWESOME = 'https://netdna.bootstrapcdn.com/font-awesome/4.7.0/fonts/fontawesome-webfont.woff';

async function download( url, file ) {
	const response = await request( url );
	if ( ! response.ok || /text\/html/.test( response.headers.get( 'content-type' ) ) ) {
		throw new Error( response.ok ? 'a web page' : `${ response.status }` );
	}
	mkdirSync( dirname( file ), { recursive: true } );
	writeFileSync( file, Buffer.from( await response.arrayBuffer() ) );
}

// Trackers, share buttons and other people's widgets: they belong to an account or a service, not to the theme.
const SERVICES = /google-analytics|googletagmanager|_gaq|gtag\(|facebook|twitter|platform\.|plusone|___gcfg|disqus|hatena|addthis|sharethis|pinterest|pinit|widgets?\.js|statcounter|quantserve|adsbygoogle|api\/read\/json|instagram|getpocket|widgetdata/i;
// What core or a behaviour of this plugin does in place of a library.
const REPLACED_BY = [
	[ /infinite|pagination/i, 'Query Loop Load More, in plugins.md' ], [ /masonry|isotope|packery|freetile|wookmark/i, 'the masonry behaviour' ], [ /flexslider|slick|swiper|cycle|carousel|slides?how|nivo/i, 'a slideshow, in plugins.md' ],
	[ /lightbox|fancybox|colorbox|magnific|photoswipe/i, 'the image block\'s lightbox' ], [ /photoset|pxu/i, 'core\'s gallery, and the photosets behaviour where rows are cropped to the shortest photo' ], [ /fitvids/i, 'core\'s embeds' ],
	[ /jquery|imagesloaded|modernizr|bootstrap|html5shiv|respond|mousewheel|polyfill/i, 'nothing: a helper of other scripts' ],
];

async function prepare() {
	if ( ! input || ! flags.name || ! flags.out ) {
		fail( 'usage: tumblr.mjs prepare <theme.html> --name "<Theme name>" --out <dir>' );
	}
	const out = resolve( flags.out );
	const slug = flags.name.toLowerCase().replace( /[^a-z0-9]+/g, '-' ).replace( /^-|-$/g, '' );
	const theme = join( out, slug );
	const written = existsSync( theme );
	// Until somebody edits it, the draft follows a new set of colours or rules.
	const drafted = written && existsSync( join( out, 'draft.json' ) ) && readFileSync( join( out, 'draft.json' ), 'utf8' ) === readFileSync( join( theme, 'theme.json' ), 'utf8' );
	const raw = readFileSync( input, 'utf8' );
	if ( ! /\{block:Posts\b/i.test( raw ) ) {
		fail( `${ input } has no {block:Posts}: it is not a Tumblr theme's HTML` );
	}
	mkdirSync( join( out, 'original/assets' ), { recursive: true } );
	cpSync( join( ROOT, 'sample' ), join( out, 'sample' ), { recursive: true } );

	const notes = new Set();
	const seen = { formats: new Set(), dropped: new Set(), unknown: new Set() };
	const options = readOptions( raw );
	// Every HTML comment goes first, conditional ones included: they hold unbalanced blocks, and second <html> tags.
	const tree = parse( raw.replace( /<!--[\s\S]*?-->/g, '' ).replace( /\/\*[\s\S]*?\*\//g, '' ), notes );
	const pages = Object.fromEntries( Object.keys( VIEWS ).filter( ( view ) => view !== 'notfound' ).map( ( view ) => [ view, renderView( tree, view, options, seen ) ] ) );

	// Assets: fonts into the theme, stylesheets beside the render, scripts out of it.
	const fonts = {}, stylesheets = [], failed = [], scripts = [], locals = new Map(), replaced = new Map(), imported = new Set();
	const links = new Set( Object.values( pages ).flatMap( ( html ) => html.match( /<link\b[^>]*>/gi ) ?? [] ).filter( ( link ) => /stylesheet/i.test( link ) ) );
	for ( const link of links ) {
		const href = unescape( link.match( /href\s*=\s*["']([^"']+)/i )?.[ 1 ] ?? '' ).replace( /^\/\//, 'https://' );
		if ( ! /^https?:/.test( href ) ) {
			continue;
		}
		try {
			if ( /fonts\.googleapis\.com/.test( href ) ) {
				await localFonts( href.replace( /^http:/, 'https:' ), join( written && ! drafted ? join( out, 'fonts' ) : theme, 'assets/fonts' ), fonts, failed );
				continue;
			}
			const css = await fetchText( href );
			const file = `assets/${ stylesheets.length + 1 }-${ basename( new URL( href ).pathname ).replace( /[^\w.-]/g, '' ).replace( /(\.css)?$/, '.css' ) }`;
			writeFileSync( join( out, 'original', file ), withProtocol( css ).replace( /url\(\s*(["']?)(?!data:|https?:|\/\/|#)([^"')]+)\1\s*\)/g, ( _, quote, path ) => `url(${ new URL( path, href ) })` ) );
			stylesheets.push( { href, file: `original/${ file }` } );
			const media = link.match( /\smedia\s*=\s*("[^"]*"|'[^']*')/i )?.[ 1 ];
			replaced.set( link, `<link rel="stylesheet" href="${ file }"${ media ? ` media=${ media }` : '' }>` );
		} catch ( error ) {
			failed.push( `${ href } (${ error.message })` );
		}
	}
	for ( const [ , href ] of Object.values( pages ).join( '\n' ).matchAll( /@import\s+(?:url\()?\s*["']?((?:https?:)?\/\/fonts\.googleapis\.com[^"')]+)/gi ) ) {
		const url = unescape( href ).replace( /^(https?:)?\/\//, 'https://' );
		if ( ! imported.has( url ) ) {
			imported.add( url );
			await localFonts( url, join( written && ! drafted ? join( out, 'fonts' ) : theme, 'assets/fonts' ), fonts, failed ).catch( ( error ) => failed.push( `${ url } (${ error.message })` ) );
		}
	}
	// Scripts are kept beside the render, to read and to run in it. They never go into the theme.
	const script = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
	for ( const [ tag, attributes, body ] of Object.values( pages ).join( '\n' ).matchAll( script ) ) {
		const src = unescape( attributes.match( /src\s*=\s*["']([^"']+)/i )?.[ 1 ] ?? '' ).replace( /^\/\//, 'https://' );
		if ( locals.has( src || body ) || ( ! src && ( ! body.trim() || /json/.test( attributes ) ) ) ) {
			continue;
		}
		const entry = { from: src || 'inline' };
		locals.set( src || body, '' );
		scripts.push( entry );
		// Scripts that an inline one loads, as yepnope and Modernizr.load do. In the render it loads the copies.
		let own = body;
		const loads = src ? [] : [ ...new Set( [ ...body.matchAll( /["']((?:https?:)?\/\/[^"'\s]+\.js)["']/g ) ].map( ( [ , address ] ) => address.replace( /^\/\//, 'https://' ) ) ) ].filter( ( address ) => ! SERVICES.test( address ) );
		for ( const address of loads ) {
			const name = `original/scripts/${ scripts.length + 1 }-${ basename( address ).replace( /[^\w.-]/g, '' ) }`;
			const loaded = { from: address, loadedBy: 'an inline script, perhaps under a condition' };
			scripts.push( loaded );
			await fetchText( address ).then( ( code ) => {
				mkdirSync( join( out, 'original/scripts' ), { recursive: true } );
				writeFileSync( join( out, name ), code );
				loaded.file = name;
				own = own.replace( new RegExp( `(["'])(https?:)?${ address.replace( /^https?:/, '' ).replace( /[.*+?^${}()|[\]\\]/g, '\\$&' ) }\\1`, 'g' ), ( _, quote ) => `${ quote }${ name.replace( 'original/', '' ) }${ quote }` );
				loaded.replacedBy = REPLACED_BY.find( ( [ known ] ) => known.test( basename( address ) ) )?.[ 1 ];
			}, ( error ) => failed.push( `${ address } (${ error.message }): what it did is unknown, so it is left out` ) );
		}
		// An inline script may name a service in passing: one that loads it, and nothing else, is meant.
		if ( ! loads.length && SERVICES.test( src || body ) && ( src || /createElement\(\s*(["']script|s\s*\))|_gaq|gtag\(|Hatena|___gcfg/.test( body ) ) ) {
			entry.kind = 'service, left out';
			continue;
		}
		const file = `scripts/${ scripts.length }-${ src ? basename( src.replace( /[?#].*/, '' ) ).replace( /[^\w.-]/g, '' ).replace( /(\.js)?$/, '.js' ) : 'inline.js' }`;
		try {
			const code = src ? await fetchText( src ) : own.replace( /(["'])\/\/(?=[\w-]+\.[\w.-]+\/)/g, '$1https://' );
			mkdirSync( join( out, 'original/scripts' ), { recursive: true } );
			writeFileSync( join( out, 'original', file ), code );
			locals.set( src || body, tag.replace( /\s(src|integrity|crossorigin|async|defer)(\s*=\s*("[^"]*"|'[^']*'))?/gi, '' ).replace( /<script\b([^>]*)>[\s\S]*/i, ( _, rest ) => `<script${ rest } src="${ file }"></script>` ) );
			entry.file = `original/${ file }`;
			entry.replacedBy = src ? REPLACED_BY.find( ( [ name ] ) => name.test( basename( src ) ) )?.[ 1 ] : undefined;
		} catch ( error ) {
			entry.kind = `not found (${ error.message })`;
			failed.push( `${ src } (${ error.message }): what it did is unknown, so it is left out` );
		}
	}
	for ( const [ view, html ] of Object.entries( pages ) ) {
		let page = html.replace( script, ( tag, attributes, body ) => {
			const src = unescape( attributes.match( /src\s*=\s*["']([^"']+)/i )?.[ 1 ] ?? '' ).replace( /^\/\//, 'https://' );
			return flags.static ? '' : locals.get( src || body ) ?? '';
		} ).replace( /<iframe\b[^>]*src=["'](?:["']|[^"']*tumblr\.com)[^>]*>(?:\s*<\/iframe>)?/gi, '' );
		replaced.forEach( ( to, from ) => ( page = page.replaceAll( from, to ) ) );
		page = withProtocol( page );
		// What a script puts there from Tumblr itself is no part of the design.
		page += '\n<style>iframe[src*="tumblr.com"]{display:none!important}</style>\n';
		page += flags.css && `\n<style>${ flags.css }</style>\n`;
		writeFileSync( join( out, 'original', `${ view }.html` ), page );
		if ( [ 'index', 'single' ].includes( view ) ) {
			writeFileSync( join( out, 'original', `${ view }.outline.html` ), page.replace( /^[\s\S]*?(?=<body)/i, '' ).replace( script, '' ).replace( /<svg\b[\s\S]*?<\/svg>/gi, '<svg/>' ).replace( /[ \t]+/g, ' ' ).replace( /\n\s*\n+/g, '\n' ) );
		}
	}

	// The starter theme, in the new theme's name.
	const prefix = slug.replace( /-/g, '_' ).replace( /^(\d)/, 'theme_$1' );
	if ( ! written ) {
		cpSync( join( ROOT, 'starter-theme' ), theme, { recursive: true } );
		for ( const file of readdirSync( theme, { recursive: true } ).filter( ( name ) => /\.(php|css|html|json)$/.test( name ) ) ) {
			const path = join( theme, file );
			writeFileSync( path, readFileSync( path, 'utf8' ).replaceAll( '__NAME__', flags.name ).replaceAll( '__SLUG__', slug ).replaceAll( '__PREFIX__', prefix ) );
		}
	}

	const everything = Object.values( pages ).join( '\n' );
	const css = [ everything, ...stylesheets.map( ( { file } ) => readFileSync( join( out, file ), 'utf8' ) ) ].join( '\n' );
	const fontSources = await otherFonts( css, join( written && ! drafted ? join( out, 'fonts' ) : theme, 'assets/fonts' ), fonts, failed );
	const images = {};
	for ( const url of new Map( ( css.replace( /@font-face\s*\{[^}]*\}/g, '' ).replace( script, '' ).match( /(?:https?:)?\/\/[^\s"'()<>?,]+\.(?:png|jpe?g|gif|svg|webp)\b/gi ) ?? [] ).map( ( address ) => [ address.replace( /^(https?:)?\/\//i, '' ), address.replace( /^\/\//, 'https://' ) ] ) ).values() ) {
		if ( SERVICES.test( url ) ) {
			continue;
		}
		const name = basename( new URL( url, 'https://example.com' ).pathname ).replace( /[^\w.-]/g, '' );
		const file = `images/${ Object.values( images ).includes( `images/${ name }` ) ? `${ Object.keys( images ).length }-` : '' }${ name }`;
		await download( url, join( out, file ) ).then( () => ( images[ url ] = file ), ( error ) => failed.push( `${ url } (${ error.message })` ) );
	}
	// A server that refuses sends one notice for every picture. One name on two hosts is the same picture.
	for ( const same of Map.groupBy( Object.entries( images ), ( [ , file ] ) => readFileSync( join( out, file ) ).toString( 'base64' ) ).values() ) {
		if ( new Set( same.map( ( [ url ] ) => basename( url ) ) ).size > 1 ) {
			same.forEach( ( [ url, file ] ) => {
				delete images[ url ];
				failed.push( `${ url } (the same picture as at another address, so maybe a notice: look at ${ file })` );
			} );
		}
	}
	// A rule for old browsers alone is no loss where the same font came from another rule.
	failed.splice( 0, failed.length, ...failed.filter( ( line ) => ! fonts[ line.split( ': no web font file' )[ 0 ] ] || ! line.includes( ': no web font file' ) ) );
	const code = scripts.filter( ( { file } ) => file ).map( ( { file } ) => readFileSync( join( out, file ), 'utf8' ) ).join( '\n' );
	const facts = {
		name: flags.name, slug, theme,
		licence: [ ...new Set( raw.replace( /\b(by|from):?\s*((?:<[^>]*>|\s)+)(?=[^\s<{])/gi, ( all, word, tags ) => ( tags.length < 200 ? `${ word } ` : all ) ).split( '\n' ).map( ( line ) => line.replace( /<!--|-->|<[^>]*>|\{[^}]*\}|&\w+;/g, ' ' ).replace( /\s+/g, ' ' ).trim() ).filter( ( line ) => /licen[sc]e|copyright|creative commons|all rights|terms:|author:|themes? (by|from)|\bfrom (https?:\/\/)?[\w-]+(\.[\w-]+)+|(designed|made|created) by|art by|credit|permission|redistribut|free to use|do not (remove|delete|copy|modify|edit)/i.test( line ) && line.length > 7 && ! /^[#.][\w-]+|[{,;]$/.test( line ) && line.length < 300 ) ) ].slice( 0, 10 ),
		options: [ ...options.values() ].map( ( { name, value, choices } ) => ( { name, default: value, ...( choices.length > 1 && { choices } ) } ) ),
		blogAppearance: Object.fromEntries( [ [ 'BackgroundColor', BLOG.backgroundcolor ], [ 'TitleColor', BLOG.titlecolor ], [ 'AccentColor', BLOG.accentcolor ], [ 'TitleFont', BLOG.titlefont ], [ 'BodyFont', BLOG.bodyfont ] ].filter( ( [ tag ] ) => new RegExp( `\\{(RGB)?${ tag }\\}`, 'i' ).test( raw ) ) ),
		...( flags.css && { addedCss: flags.css } ),
		postTypes: [ ...seen.formats ], dropped: [ ...seen.dropped ].sort(), unknown: [ ...seen.unknown ].sort(), repairs: [ ...notes ],
		fontFace: fonts,
		fontSources, images, stylesheets, failed, scripts,
		dates: readDates( raw ), plugins: likelyPlugins( raw, code, options ),
	};
	const tags = join( out, 'tags.md' );
	writeFileSync( tags, tagRows( raw ) );
	writeFileSync( join( out, 'facts.json' ), JSON.stringify( facts, null, 2 ) );
	// The pictures of the original, for check to compare with, and the values of its first post.
	const jobs = Object.keys( pages ).flatMap( ( view ) => [ 1200, 390, 320 ].map( ( width ) => ( chrome ) => capture( chrome, out, view, width ) ) );
	const [ drawn, ...sides ] = await together( [ ( chrome ) => readDesign( chrome, out ), ...jobs ] );
	console.log( JSON.stringify( facts, null, 2 ) );
	sides.flatMap( ( { hidden } ) => hidden ).forEach( ( line ) => console.log( line ) );
	console.log( `\n== The design, measured on the original${ written && ! drafted ? '' : ' and written into the theme' }: look at the pictures, and correct what is wrong` );
	draft( drawn, facts, ! written || drafted ).forEach( ( line ) => console.log( `   ${ line }` ) );
	console.log( `\n   pictures of the original: ${ join( out, 'original/captures' ) }/{index,single,page,…}-{1200,390}.png\n   the theme's tags and their blocks: ${ tags }` );
	const unstyled = failed.filter( ( line ) => [ ...raw.matchAll( /<link\b[^>]*stylesheet[^>]*>/gi ) ].some( ( [ link ] ) => link.includes( line.split( ' (' )[ 0 ].replace( /^https?:/, '' ) ) ) );
	if ( unstyled.length ) {
		console.log( `\n   A STYLESHEET IS MISSING, so the original may look wrong: ${ unstyled.join( '; ' ) }. Without a status such as 404 it was the connection: run prepare again` );
	}
	console.log( `TUMBLR_PREPARED theme=${ theme }${ written ? ' (kept as it was)' : '' } original=${ join( out, 'original' ) } facts=${ join( out, 'facts.json' ) }` );
}

/** An address without a protocol, //host/path, leads nowhere in a page that is opened from disk. */
const withProtocol = ( code ) => code
	.replace( /((?:href|src|poster)\s*=\s*["']?|url\(\s*["']?|@import\s+["'])\/\/(?=[\w-]+\.)/gi, '$1https://' )
	.replace( /srcset\s*=\s*("[^"]*"|'[^']*')/gi, ( list ) => list.replace( /(["',]\s*)\/\/(?=[\w-]+\.)/g, '$1https://' ) );

const DATES = {
	dayofmonth: 'j', dayofmonthwithzero: 'd', dayofmonthsuffix: 'S', dayofweek: 'l', shortdayofweek: 'D', dayofweeknumber: 'N', dayofyear: 'z', weekofyear: 'W', month: 'F', shortmonth: 'M', monthnumber: 'n', monthnumberwithzero: 'm',
	year: 'Y', shortyear: 'y', ampm: 'a', capitalampm: 'A', '12hour': 'g', '12hourwithzero': 'h', '24hour': 'G', '24hourwithzero': 'H', minutes: 'i', seconds: 's', beats: 'B', timestamp: 'U',
};

/** Each run of date tags in the theme, as the format attribute of core/post-date. */
function readDates( raw ) {
	const tag = `\\{(?:${ Object.keys( DATES ).join( '|' ) })\\}`;
	const runs = raw.match( new RegExp( `${ tag }(?:[^<>{}]{0,12}${ tag })*`, 'gi' ) ) ?? [];
	const ago = /\{TimeAgo\}/i.test( raw ) ? { '{TimeAgo}': 'human-diff' } : {};
	return Object.assign( ago, Object.fromEntries( [ ...new Set( runs ) ].map( ( run ) => [ run, run.replace( /\{(\w+)\}|([a-z\\])/gi, ( _, name, letter ) => ( name ? DATES[ name.toLowerCase() ] : `\\${ letter }` ) ).replace( /&nbsp;|\s+/g, ' ' ) ] ) ) );
}

/** The rows of tumblr-map.md for the tags this theme uses, with what is said around its tables. */
function tagRows( raw ) {
	// {lang:Page CurrentPage of TotalPages} holds two more tags.
	const translated = [ ...raw.matchAll( /\{lang:([^{}\n]+)\}/gi ) ].flatMap( ( [ , words ] ) => words.split( /\W+/ ) ).filter( Boolean ).map( ( word ) => [ word, word ] );
	const used = new Set( [ ...raw.matchAll( /\{\/?((?:block:)?[a-z0-9]+)[^{}\n]*\}/gi ), ...translated ].flatMap( ( [ , name ] ) => [ name, name.replace( /^(RGB|JSPlaintext|JS|Plaintext|URLEncoded)(?=[A-Z])/, '' ), name.replace( /^block:/i, '' ) ] ).map( ( name ) => name.toLowerCase() ) );
	const uses = ( row ) => {
		// The table of dates has two pairs of columns.
		const cells = row.split( '|' );
		const cell = cells.length > 5 ? cells[ 1 ] + cells[ 3 ] : cells[ 1 ];
		const names = [ ...cell.matchAll( /\{([^{}]+)\}/g ) ].map( ( [ , name ] ) => name.toLowerCase() );
		const paths = [ ...cell.matchAll( /`(\/\w+)`/g ) ].map( ( [ , path ] ) => path );
		return ! names.length && ! paths.length || names.some( ( name ) => ( name.endsWith( '…' ) ? [ ...used ].some( ( item ) => item.startsWith( name.slice( 0, -1 ) ) ) : used.has( name ) ) ) || paths.some( ( path ) => new RegExp( `["'/]${ path.slice( 1 ) }\\b` ).test( raw ) );
	};
	const map = readFileSync( join( ROOT, 'skills/tumblr-to-block-theme/references/tumblr-map.md' ), 'utf8' );
	return map.split( '\n' ).filter( ( line, index, lines ) => ! line.startsWith( '|' ) || /^\|[-| ]+\|$/.test( line ) || /^\|[-| ]+\|$/.test( lines[ index + 1 ] ?? '' ) || uses( line ) ).join( '\n' );
}

/** The plugins that plugins.md recommends for what this theme does, for serve to have ready. */
function likelyPlugins( raw, code, options ) {
	const asked = [ ...options.values() ].filter( ( { name } ) => /infinite|endless|load ?more/i.test( name ) );
	const off = asked.length && asked.every( ( { value } ) => /^(0|)$/.test( value ) );
	return [
		[ 'query-loop-load-more', ! off && /infinite-?_?scroll|load-?_?more/i.test( raw + code ) ],
		[ 'jetpack', /\{(Like|Reblog)Button|\{ReblogURL|\{block:RelatedPosts|addthis|sharethis|facebook\.com\/shar|twitter\.com\/(share|intent)|pinterest\.com\/pin\/create|flexslider|bxslider|nivo/i.test( raw ) ],
		[ 'blocks/scroll-to-top', /(scroll|back|go)-?_?to-?_?top/i.test( raw ) ],
		[ 'blocks/marquee', /<marquee/i.test( raw ) ],
		[ 'a8cteam51/a8csp-holiday-snow', /snow-?(storm|fall|flake)/i.test( raw + code ) ],
	].filter( ( [ , wanted ] ) => wanted ).map( ( [ name ] ) => name );
}

/**
 * What can be measured without knowing the theme's class names: the first sample post is found by its words. A post's box
 * is the outermost thing around it, and around no other post, that has a background, a border or a shadow.
 */
const DESIGN = `( () => {
	const holding = ( words, root = document.body ) => {
		const walker = document.createTreeWalker( root, NodeFilter.SHOW_TEXT );
		while ( walker.nextNode() ) {
			const element = walker.currentNode.parentElement;
			if ( walker.currentNode.textContent.trim().replace( /\\s+/g, ' ' ).startsWith( words ) && element.getClientRects().length && ! /^(SCRIPT|STYLE|TITLE)$/.test( element.tagName ) ) return element;
		}
	};
	const clear = ( color ) => /^rgba\\(.*, 0\\)$/.test( color );
	const type = ( element ) => {
		if ( ! element ) return null;
		const style = getComputedStyle( element );
		return { size: parseFloat( style.fontSize ), line: parseFloat( style.lineHeight ) || 0, weight: style.fontWeight, family: style.fontFamily, color: style.color, transform: style.textTransform, spacing: style.letterSpacing, decoration: style.textDecorationLine };
	};
	const page = [ document.body, document.documentElement ].map( ( element ) => getComputedStyle( element ) );
	const background = page.map( ( style ) => style.backgroundColor ).find( ( color ) => ! clear( color ) ) ?? 'rgb(255, 255, 255)';
	const text = holding( 'The opening paragraph' );
	if ( ! text ) return { background };
	const next = holding( 'The caption of the photo' );
	const parents = [];
	for ( let element = text; element && element !== document.body && ! ( next && element.contains( next ) ); element = element.parentElement ) parents.push( element );
	const boxes = next ? parents.filter( ( element ) => {
		const style = getComputedStyle( element );
		return element.getBoundingClientRect().height > 60 && ( ( ! clear( style.backgroundColor ) && style.backgroundColor !== background ) || [ 'Top', 'Right', 'Bottom', 'Left' ].some( ( side ) => parseFloat( style[ 'border' + side + 'Width' ] ) && style[ 'border' + side + 'Style' ] !== 'none' && ! clear( style[ 'border' + side + 'Color' ] ) ) || style.boxShadow !== 'none' || style.backgroundImage !== 'none' );
	} ) : [];
	const box = boxes.at( -1 );
	const at = ( element ) => element.getBoundingClientRect();
	const following = next && ( () => { let element = next; while ( element.parentElement && ! element.parentElement.contains( text ) ) element = element.parentElement; return element; } )();
	const post = box ?? parents.at( -1 );
	const look = box && getComputedStyle( box );
	const heading = holding( 'A heading in the post' );
	return {
		background, picture: page.some( ( style ) => style.backgroundImage !== 'none' ),
		body: type( text ), width: Math.round( at( text ).width ), link: type( text.querySelector( 'a' ) ), title: type( holding( 'A sample text post' ) ), heading: type( heading ), site: type( holding( 'Sample Blog' ) ), small: type( holding( 'garden', post ) ?? holding( '#garden', post ) ),
		grid: following && ( () => {
			// The columns, from where the posts stand.
			const wide = at( parents.at( -1 ) ).width;
			const inner = box ? at( box ).width : wide;
			const lefts = [ ...new Set( [ ...following.parentElement.children ].filter( ( element ) => Math.abs( at( element ).width - wide ) < 2 ).map( ( element ) => Math.round( at( element ).left ) ) ) ].sort( ( one, two ) => one - two );
			const style = getComputedStyle( parents.at( -1 ) );
			const padding = box && box !== parents.at( -1 ) ? 0 : parseFloat( style.paddingLeft ) + parseFloat( style.paddingRight );
			const column = Math.round( box ? inner : wide - padding );
			return lefts.length > 1 ? { count: lefts.length, column, gap: Math.max( 0, lefts[ 1 ] - lefts[ 0 ] - column ) } : null;
		} )(),
		gap: following && Math.round( at( following ).top - at( post ).bottom ), below: following && at( following ).left < at( post ).right && at( following ).top > at( post ).top + 20,
		box: box && { width: Math.round( at( box ).width ), left: Math.round( at( text ).left - at( box ).left ), background: look.backgroundColor, picture: look.backgroundImage !== 'none', radius: look.borderRadius, shadow: look.boxShadow, padding: [ look.paddingTop, look.paddingBottom ], border: Object.fromEntries( [ 'Top', 'Right', 'Bottom', 'Left' ].map( ( side ) => [ side.toLowerCase(), parseFloat( look[ 'border' + side + 'Width' ] ) && look[ 'border' + side + 'Style' ] !== 'none' ? [ look[ 'border' + side + 'Width' ], look[ 'border' + side + 'Style' ], look[ 'border' + side + 'Color' ] ] : null ] ) ) },
	};
} )()`;

/** The glyphs of icon fonts in view: what each stands beside, its code and its font. */
const ICONS = `( () => {
	const icons = {};
	for ( const element of document.querySelectorAll( 'body *' ) ) {
		if ( ! element.checkVisibility( { opacityProperty: true, visibilityProperty: true } ) ) continue;
		for ( const part of [ '::before', '::after', '' ] ) {
			const style = getComputedStyle( element, part || null );
			const text = part ? style.content : [ ...element.childNodes ].filter( ( node ) => node.nodeType === 3 ).map( ( node ) => node.textContent ).join( '' );
			const glyph = text.match( /[\\uE000-\\uF8FF]/ )?.[ 0 ];
			if ( ! glyph || ( part && style.display === 'none' ) ) continue;
			const name = element.tagName.toLowerCase() + ( element.id && '#' + element.id ) + [ ...element.classList ].slice( 0, 2 ).map( ( item ) => '.' + item ).join( '' ) + part;
			const key = glyph.codePointAt( 0 ).toString( 16 ) + style.fontFamily.split( ',' )[ 0 ];
			icons[ key ] ??= '\\\\' + glyph.codePointAt( 0 ).toString( 16 ) + ' of ' + style.fontFamily.split( ',' )[ 0 ] + ', ' + style.fontSize + ' ' + style.color + ', on ' + name + ' in ' + ( element.parentElement.className || element.parentElement.tagName.toLowerCase() ).toString().trim().split( /\\s+/ )[ 0 ] + ( element.textContent.trim() ? ' ("' + element.textContent.trim().replace( /\\s+/g, ' ' ).slice( 0, 30 ) + '")' : '' );
		}
	}
	return Object.values( icons );
} )()`;

async function readDesign( chrome, out ) {
	const icons = new Set();
	const read = async ( view ) => {
		await chrome.width( 1200 );
		await chrome.go( pathToFileURL( join( out, 'original', `${ view }.html` ) ).href );
		( await chrome.run( ICONS ) ).forEach( ( icon ) => icons.add( icon ) );
		return chrome.run( DESIGN );
	};
	const index = await read( 'index' );
	// A grid of tiles shows no text on its front page. How a post is set is then on its own page.
	const single = await read( 'single' );
	return { ...( index.body ? index : { ...single, box: null, gap: null, tiles: true } ), icons: [ ...icons ], single };
}

/** Puts the measured values into the starter's theme.json and post style, and returns a line on each. */
function draft( design, facts, write ) {
	if ( ! design.body ) {
		return [ ...design.icons.map( ( icon ) => `icon: ${ icon }` ), 'nothing could be measured: the sample text is not on the index or the single view' ];
	}
	const { body, link, title, site, small, box } = design;
	const lines = [];
	const hex = ( color ) => {
		const [ red, green, blue, alpha = 1 ] = color.match( /[\d.]+/g ).map( Number );
		return '#' + [ red, green, blue, ...( alpha < 1 ? [ Math.round( alpha * 255 ) ] : [] ) ].map( ( part ) => Math.round( part ).toString( 16 ).padStart( 2, '0' ) ).join( '' );
	};
	const path = join( facts.theme, 'theme.json' ), stylePath = join( facts.theme, 'styles/blocks/post.json' );
	const json = JSON.parse( readFileSync( join( ROOT, 'starter-theme/theme.json' ), 'utf8' ) );
	const style = JSON.parse( readFileSync( join( ROOT, 'starter-theme/styles/blocks/post.json' ), 'utf8' ) );
	const palette = { base: hex( design.background ), contrast: hex( body.color ), accent: hex( link?.color ?? body.color ) };
	json.settings.color.palette.forEach( ( item ) => ( item.color = palette[ item.slug ] ) );
	lines.push( `colours: page ${ palette.base }${ design.picture ? ', with a background picture, which is not set' : '' }, text ${ palette.contrast }, links ${ palette.accent }${ link && ! link.decoration.includes( 'underline' ) ? ', not underlined' : '' }` );
	// The theme's own colour options, by their names. A theme with dozens of them has them for parts of the page.
	const named = facts.options.filter( ( { name } ) => name.startsWith( 'color:' ) ).map( ( { name, default: color } ) => [ name.slice( 6 ).trim(), color.trim().toLowerCase() ] ).filter( ( [ , color ] ) => /^#[0-9a-f]{6}$/.test( color ) );
	if ( named.length <= 12 ) {
		for ( const [ name, color ] of named ) {
			let slug = name.toLowerCase().replace( /[^a-z0-9]+/g, '-' ).replace( /^-|-$/g, '' );
			slug = [ 'text', 'link', 'border', 'base', 'contrast', 'accent' ].includes( slug ) ? `theme-${ slug }` : slug;
			if ( slug && ! json.settings.color.palette.some( ( item ) => item.color === color || item.slug === slug ) ) {
				json.settings.color.palette.push( { slug, name, color } );
			}
		}
		const added = json.settings.color.palette.slice( 3 );
		lines.push( ...( added.length ? [ `the theme's other colour options, in the palette: ${ added.map( ( item ) => `${ item.slug } ${ item.color }` ).join( ', ' ) }. Take out what nothing uses` ] : [] ) );
	}
	if ( link && ! link.decoration.includes( 'underline' ) ) {
		json.styles.elements.link.typography = { textDecoration: 'none' };
	}

	const sizes = { small: small?.size, medium: body.size, large: title?.size, 'x-large': site?.size > ( title?.size ?? body.size ) ? site.size : undefined };
	json.settings.typography.fontSizes.forEach( ( item ) => ( item.size = sizes[ item.slug ] ? `${ Math.round( sizes[ item.slug ] ) }px` : item.size ) );
	json.styles.typography.lineHeight = body.line ? String( Math.round( body.line / body.size * 100 ) / 100 ) : 'normal';
	lines.push( `sizes: text ${ Math.round( body.size ) }px/${ json.styles.typography.lineHeight } (medium), post title ${ title ? `${ Math.round( title.size ) }px` : 'not found' } (large), blog title ${ site ? `${ Math.round( site.size ) }px${ sizes[ 'x-large' ] ? ' (x-large)' : '' }` : 'not found' }, tags ${ small ? `${ Math.round( small.size ) }px` : 'not found' } (small)` );

	const families = [ [ 'body', 'Body', body.family ], ...( title && title.family !== body.family ? [ [ 'heading', 'Headings', title.family ] ] : [] ), ...( site && ! [ body.family, title?.family ].includes( site.family ) ? [ [ 'blog-title', 'Blog title', site.family ] ] : [] ) ];
	json.settings.typography.fontFamilies = families.map( ( [ slug, name, fontFamily ] ) => {
		const own = fontFamily.split( ',' ).map( ( item ) => item.trim().replace( /^["']|["']$/g, '' ) ).find( ( item ) => facts.fontFace[ item ] ?? facts.fontFace[ `Font ${ item }` ] );
		const faces = own && ( facts.fontFace[ own ] ?? facts.fontFace[ `Font ${ own }` ] );
		lines.push( `font, ${ name.toLowerCase() }: ${ fontFamily }${ faces ? `, ${ faces.length } file${ faces.length > 1 ? 's' : '' }` : '' }` );
		return { slug, name, fontFamily: faces && ! facts.fontFace[ own ] ? fontFamily.replace( own, `Font ${ own }` ) : fontFamily, ...( faces && { fontFace: faces } ) };
	} );
	const heading = json.styles.elements.heading.typography;
	if ( title ) {
		Object.assign( heading, { fontWeight: title.weight, ...( title.line && { lineHeight: String( Math.round( title.line / title.size * 100 ) / 100 ) } ), ...( families.some( ( [ slug ] ) => slug === 'heading' ) && { fontFamily: 'var:preset|font-family|heading' } ) } );
		lines.push( `post title: weight ${ title.weight }, ${ hex( title.color ) }${ title.transform === 'none' ? '' : `, ${ title.transform }` }. The headings have its weight${ design.heading && Math.abs( design.heading.size - title.size ) > 1 ? `; one inside a post is ${ Math.round( design.heading.size ) }px` : '' }` );
	}
	if ( site ) {
		const size = Object.entries( sizes ).find( ( [ , value ] ) => value && Math.round( value ) === Math.round( site.size ) )?.[ 0 ];
		Object.assign( json.styles.blocks[ 'core/site-title' ].typography, { fontSize: size ? `var:preset|font-size|${ size }` : `${ Math.round( site.size ) }px`, fontWeight: site.weight, ...( families.some( ( [ slug ] ) => slug === 'blog-title' ) && { fontFamily: 'var:preset|font-family|blog-title' } ) } );
		lines.push( `blog title: weight ${ site.weight }, ${ hex( site.color ) }` );
	}

	const grid = design.gap !== null && ! design.below && design.grid;
	const width = grid ? grid.count * grid.column + ( grid.count - 1 ) * grid.gap : box ? box.width : design.width;
	json.settings.layout = { contentSize: `${ width }px`, wideSize: `${ width }px` };
	lines.push( `width of ${ grid ? 'the grid' : 'a post' }: ${ width }px. wideSize is the same: set it to the width of the header or of posts and sidebar together` );
	if ( box ) {
		const border = Object.entries( box.border ).filter( ( [ , side ] ) => side );
		const same = border.length === 4 && new Set( border.map( ( [ , side ] ) => side.join() ) ).size === 1;
		const clear = /, 0\)$/.test( box.background );
		const part = ( [ width, how, color ] ) => ( { width: `${ Math.max( 1, Math.round( parseFloat( width ) ) ) }px`, style: how, color: hex( color ) } );
		json.settings.custom.post.gutter = `${ box.left }px`;
		if ( ! clear ) {
			json.settings.color.palette.push( { slug: 'surface', name: 'Post background', color: hex( box.background ) } );
		}
		style.styles = {
			...( ! clear && { color: { background: 'var:preset|color|surface' } } ),
			...( ( border.length || parseFloat( box.radius ) ) && { border: { ...( same ? part( border[ 0 ][ 1 ] ) : Object.fromEntries( border.map( ( [ side, value ] ) => [ side, part( value ) ] ) ) ), ...( parseFloat( box.radius ) && { radius: box.radius } ) } } ),
			...( box.shadow !== 'none' && { shadow: box.shadow } ),
			spacing: { padding: { top: `${ Math.round( parseFloat( box.padding[ 0 ] ) ) }px`, bottom: `${ Math.round( parseFloat( box.padding[ 1 ] ) ) }px` } },
		};
		lines.push( `post box: ${ clear ? 'no background' : hex( box.background ) }, ${ border.length ? border.map( ( [ side, value ] ) => `${ side } ${ part( value ).width } ${ value[ 1 ] } ${ hex( value[ 2 ] ) }` ).join( ', ' ) : 'no border' }, radius ${ box.radius }, shadow ${ box.shadow }, text ${ box.left }px in (the gutter)${ box.picture ? '. A PICTURE IS ITS BACKGROUND, which is not set' : '' }` );
	} else {
		lines.push( design.tiles ? 'the index shows no post text: a grid of tiles, or titles alone. See layouts.md' : 'post box: none, the post stands on the page' );
	}
	if ( design.gap > 0 && design.gap < 300 && design.below ) {
		lines.push( `between posts: ${ design.gap }px` );
		const posts = join( facts.theme, 'parts/posts.html' );
		if ( write ) {
			writeFileSync( posts, readFileSync( posts, 'utf8' ).replace( /(<!-- wp:post-template \{"style":\{"spacing":\{"blockGap":)"[^"]*"/, `$1"${ design.gap }px"` ) );
		}
	} else if ( design.gap !== null && ! design.below ) {
		const posts = join( facts.theme, 'parts/posts.html' );
		lines.push( `the posts stand beside each other${ grid ? `: ${ grid.count } columns of ${ grid.column }px, ${ grid.gap }px apart, set in parts/posts.html. Where they close up, add the masonry behaviour` : ': a grid' }. See layouts.md` );
		if ( write && grid ) {
			writeFileSync( posts, readFileSync( posts, 'utf8' ).replace( /<!-- wp:post-template \{.*\} -->/, `<!-- wp:post-template {"style":{"spacing":{"blockGap":"${ grid.gap }px"}},"layout":{"type":"grid","columnCount":${ grid.count },"minimumColumnWidth":"${ Math.min( 260, grid.column ) }px"}} -->` ) );
		}
	}
	const alone = design.single?.body;
	if ( alone && ! design.tiles && ( Math.abs( alone.size - body.size ) >= 1 || Math.abs( design.single.width - design.width ) > 10 ) ) {
		lines.push( `a post on its own page is different: its text is ${ design.single.width }px wide, ${ Math.round( alone.size ) }px/${ Math.round( alone.line / alone.size * 100 ) / 100 }${ design.single.title ? `, its title ${ Math.round( design.single.title.size ) }px` : '' }. That goes into single.html` );
	}
	design.icons.forEach( ( icon ) => lines.push( `icon: ${ icon }` ) );
	if ( write ) {
		writeFileSync( path, JSON.stringify( json, null, '\t' ) + '\n' );
		writeFileSync( join( facts.theme, '../draft.json' ), JSON.stringify( json, null, '\t' ) + '\n' );
		writeFileSync( stylePath, JSON.stringify( style, null, '\t' ) + '\n' );
	}
	return lines;
}

/* ---------------------------------------------------------------- serve */

function readFacts() {
	if ( ! flags.out || ! existsSync( join( resolve( flags.out ), 'facts.json' ) ) ) {
		fail( '--out must be a directory that prepare made' );
	}
	return JSON.parse( readFileSync( join( resolve( flags.out ), 'facts.json' ), 'utf8' ) );
}

const SIDEBAR_PART = `<!-- wp:group {"metadata":{"name":"Sidebar"},"layout":{"type":"default"}} -->
<div class="wp-block-group">
	<!-- wp:site-tagline /-->

	<!-- wp:navigation {"overlayMenu":"never","layout":{"type":"flex","orientation":"vertical"}} -->
		<!-- wp:page-list /-->
	<!-- /wp:navigation -->

	<!-- wp:search {"label":"Search","showLabel":false,"placeholder":"Search","buttonText":"Search"} /-->
</div>
<!-- /wp:group -->
`;

function sidebar() {
	const { theme } = readFacts();
	if ( ! [ 'left', 'right' ].includes( input ) ) {
		fail( 'usage: tumblr.mjs sidebar --out <dir> left|right [--width 300px] [--gap 40px] [--band] [--edge [--inset 40px]] [--at middle|bottom] [--static] [--only single]' );
	}
	const indent = ( markup ) => markup.replace( /^\n+|\s+$/g, '' ).replace( /^(?=.)/gm, '\t' );
	const header = '<!-- wp:template-part {"slug":"header","tagName":"header","area":"header"} /-->';
	const footer = '<!-- wp:template-part {"slug":"footer","tagName":"footer","area":"footer"} /-->';
	const part = flags.band ? '<!-- wp:template-part {"slug":"sidebar","tagName":"aside"} /-->' : header;
	// In the middle or at the bottom of the window, the group is as tall as the window and lines up what it holds.
	const at = { middle: 'center', bottom: 'bottom' }[ flags.at ];
	if ( flags.at && ! at ) {
		fail( '--at is middle or bottom. Without it the sidebar is at the top' );
	}
	const place = [ ...( flags.static ? [] : [ '"position":{"type":"sticky","top":"0px"}' ] ), ...( at ? [ '"dimensions":{"minHeight":"100vh"},"@mobile":{"dimensions":{"minHeight":"0px"}}' ] : [] ) ].join( ',' );
	// A part's wrapper is as tall as what it holds, so the group that sticks stands around the part, in the column.
	const side = `<!-- wp:column {"width":"${ flags.width }"} -->
<div class="wp-block-column" style="flex-basis:${ flags.width }">
	<!-- wp:group {"metadata":{"name":"Sidebar"},${ place && `"style":{${ place }},` }"layout":${ at ? `{"type":"flex","orientation":"vertical","flexWrap":"nowrap","justifyContent":"stretch","verticalAlignment":"${ at }"}` : '{"type":"default"}' }} -->
	<div class="wp-block-group"${ at ? ' style="min-height:100vh"' : '' }>
		${ part }
	</div>
	<!-- /wp:group -->
</div>
<!-- /wp:column -->`;
	const only = flags.only?.split( ',' );
	const wide = `{"type":"constrained","contentSize":"calc(var(--wp--style--global--content-size) + ${ flags.width } + ${ flags.gap })"}`;
	const layout = flags.edge ? '{"type":"default"}' : wide;
	const files = readdirSync( join( theme, 'templates' ) ).filter( ( file ) => ! only || only.includes( file.replace( '.html', '' ) ) ).map( ( file ) => join( theme, 'templates', file ) );
	if ( ! files.length ) {
		fail( `no template is called ${ flags.only }` );
	}
	for ( const file of files ) {
		const markup = readFileSync( file, 'utf8' ).trim();
		if ( ! markup.startsWith( header ) || ! markup.endsWith( footer ) || markup.includes( 'wp:columns' ) ) {
			fail( `${ file } is no longer a header part, a main and a footer part: run sidebar before editing the templates` );
		}
		let main = markup.slice( header.length, -footer.length ).trim();
		if ( flags.edge ) {
			// Beside a sidebar at the window's edge the posts start next to it, not in the middle of what is left.
			main = main.replace( '"layout":{"type":"constrained"}} -->\n<main', '"layout":{"type":"constrained","justifyContent":"left"}} -->\n<main' );
		}
		const content = `<!-- wp:column -->
<div class="wp-block-column">
${ indent( flags.band ? main : `${ main }\n\n${ footer }` ) }
</div>
<!-- /wp:column -->`;
		const page = `<!-- wp:group {"metadata":{"name":"Page"},"style":{"spacing":{"margin":{"top":"0"}${ flags.inset ? `,"padding":{"right":"${ flags.inset }","left":"${ flags.inset }"}},"@mobile":{"spacing":{"padding":{"right":"20px","left":"20px"}}` : '' }}},"layout":${ layout }} -->
<div class="wp-block-group" style="margin-top:0${ flags.inset ? `;padding-right:${ flags.inset };padding-left:${ flags.inset }` : '' }">
	<!-- wp:columns {"style":{"spacing":{"blockGap":{"top":"var:preset|spacing|40","left":"${ flags.gap }"}}}} -->
	<div class="wp-block-columns">
${ indent( indent( input === 'left' ? `${ side }\n\n${ content }` : `${ content }\n\n${ side }` ) ) }
	</div>
	<!-- /wp:columns -->
</div>
<!-- /wp:group -->`;
		writeFileSync( file, ( flags.band ? [ header, page, footer ] : [ page ] ).join( '\n\n' ) + '\n' );
	}
	if ( flags.band ) {
		writeFileSync( join( theme, 'parts/sidebar.html' ), SIDEBAR_PART );
		if ( ! only ) {
			// The sidebar has the tagline and the menu now, and the header is as wide as the page under it.
			const top = join( theme, 'parts/header.html' );
			writeFileSync( top, readFileSync( top, 'utf8' ).replace( '"layout":{"type":"constrained"}} -->', `"layout":${ flags.edge ? '{"type":"constrained","contentSize":"100%"}' : wide }} -->` ).replace( /\n\n\t<!-- wp:site-tagline[^>]*-->/, '' ).replace( /\n\n\t<!-- wp:navigation [\s\S]*?<!-- \/wp:navigation -->/, '' ) );
		}
		const json = join( theme, 'theme.json' );
		writeFileSync( json, readFileSync( json, 'utf8' ).replace( /("templateParts":\s*\[)/, '$1\n\t\t{ "name": "sidebar", "title": "Sidebar", "area": "uncategorized" },' ) );
	}
	// Core stacks columns below 782px: what is set for phones starts there too.
	const settings = join( theme, 'theme.json' );
	writeFileSync( settings, readFileSync( settings, 'utf8' ).replace( /("mobile":\s*)"600px"/, '$1"781px"' ) );
	console.log( `TUMBLR_SIDEBAR ${ input }, ${ flags.width }: ${ files.length } templates rewritten; the sidebar is parts/${ flags.band ? 'sidebar' : 'header' }.html${ flags.band ? '' : ', which still has the padding of a header: take it out' }` );
}

const BEHAVIOURS = {
	masonry: { block: 'core/post-template', styles: { masonry: 'Masonry' } },
	photosets: { block: 'core/post-content', styles: { photosets: 'Photosets' } },
	keys: { block: 'core/query', styles: { keys: 'Keyboard shortcuts' } },
	'page-count': { block: 'core/query-pagination-numbers', styles: { 'page-count': 'Page count' } },
};

function add() {
	if ( flags.style && ! flags.block ) {
		fail( '--style needs --block core/<name>: the block that gets the style' );
	}
	const { theme, slug } = readFacts();
	const prefix = slug.replace( /-/g, '_' ).replace( /^(\d)/, 'theme_$1' );
	const path = join( theme, 'functions.php' );
	let php = readFileSync( path, 'utf8' );
	for ( const name of inputs ) {
		const own = flags.block && ! BEHAVIOURS[ name ];
		const behaviour = own ? { block: flags.block, styles: { [ name ]: flags.label ?? name.replace( /-/g, ' ' ).replace( /^./, ( first ) => first.toUpperCase() ) } } : BEHAVIOURS[ name ] ?? fail( `there is no behaviour ${ name }: ${ Object.keys( BEHAVIOURS ).join( ', ' ) }. A new one needs --block` );
		const filter = join( ROOT, `behaviours/${ name }.php` );
		// What PHP does has no script, and neither has a style.
		const still = flags.style || ( ! own && existsSync( filter ) );
		if ( existsSync( join( theme, `assets/js/${ name }.js` ) ) ) {
			fail( `the theme has ${ name } already` );
		}
		const list = php.match( /\$stylesheets = array\(\n([\s\S]*?)\t\);/ )?.[ 1 ] ?? fail( `${ path } has no $stylesheets list any more: add ${ name } by hand from ${ join( ROOT, 'behaviours' ) }` );
		const file = `${ behaviour.block.replace( '/', '-' ) }.css`;
		const sheet = join( theme, 'assets/css/blocks', file );
		if ( php.includes( `'name'  => '${ name }'` ) ) {
			fail( `the theme has ${ name } already` );
		}
		if ( ! still ) {
			mkdirSync( join( theme, 'assets/js' ), { recursive: true } );
		}
		still || writeFileSync( join( theme, `assets/js/${ name }.js` ), own ? `/**\n * Says what it does, and what the page does without it.\n */\nfor ( const block of document.querySelectorAll( '.is-style-${ name }' ) ) {\n}\n` : readFileSync( join( ROOT, `behaviours/${ name }.js` ), 'utf8' ) );
		const style = join( ROOT, `behaviours/${ name }.css` );
		const styled = own || existsSync( style );
		const selector = `.wp-block-${ behaviour.block.replace( /^core\//, '' ).replace( '/', '-' ) }.is-style-${ name }`;
		if ( styled ) {
			writeFileSync( sheet, [ existsSync( sheet ) && readFileSync( sheet, 'utf8' ).trim(), own ? `${ selector } {\n}` : readFileSync( style, 'utf8' ).trim() ].filter( Boolean ).join( '\n\n' ) + '\n' );
		}
		if ( styled && ! list.includes( `'${ behaviour.block }'` ) ) {
			const rows = [ ...list.matchAll( /'([\w\/-]+)'\s*=>\s*'([\w.-]+)'/g ) ].map( ( [ , block, css ] ) => [ block, css ] ).concat( [ [ behaviour.block, file ] ] ).sort( ( [ one ], [ two ] ) => ( one < two ? -1 : 1 ) );
			const longest = Math.max( ...rows.map( ( [ block ] ) => block.length ) );
			php = php.replace( list, rows.map( ( [ block, css ] ) => `\t\t'${ block }'${ ' '.repeat( longest - block.length ) } => '${ css }',\n` ).join( '' ) );
		}
		if ( ! php.includes( `${ prefix }_behaviours` ) ) {
			php = `${ php.trimEnd() }

/**
 * Registers the block styles whose look is in a stylesheet or a script.
 */
function ${ prefix }_behaviours() {
}
add_action( 'init', '${ prefix }_behaviours' );
`;
		}
		if ( ! still && ! php.includes( `${ prefix }_behaviour_scripts` ) ) {
			php = `${ php.trimEnd() }

/**
 * Loads the script of a block style, on the pages that use the style.
 *
 * @param string $html  The rendered block.
 * @param array  $block The parsed block.
 * @return string The same block.
 */
function ${ prefix }_behaviour_scripts( $html, $block ) {
	$scripts = array(
	);

	$classes = explode( ' ', $block['attrs']['className'] ?? '' );

	foreach ( $scripts as $style => $script ) {
		if ( in_array( "is-style-$style", $classes, true ) ) {
			wp_enqueue_script_module( "${ slug }-$script", get_theme_file_uri( "assets/js/$script.js" ), array(), wp_get_theme()->get( 'Version' ) );
		}
	}

	return $html;
}
add_filter( 'render_block', '${ prefix }_behaviour_scripts', 10, 2 );
`;
		}
		if ( ! own && existsSync( filter ) ) {
			php = `${ php.trimEnd() }\n\n${ readFileSync( filter, 'utf8' ).replace( '<?php\n', '' ).replaceAll( '__PREFIX__', () => prefix ).replaceAll( '__SLUG__', () => slug ) }`;
		}
		const styles = Object.entries( behaviour.styles );
		php = php.replace( `function ${ prefix }_behaviours() {\n`, ( start ) => start + styles.map( ( [ style, label ] ) => `\tregister_block_style(\n\t\t'${ behaviour.block }',\n\t\tarray(\n\t\t\t'name'  => '${ style }',\n\t\t\t'label' => __( '${ label }', '${ slug }' ),\n\t\t)\n\t);\n` ).join( '' ) )
			.replace( '\t$scripts = array(\n', ( start ) => start + ( still ? [] : styles ).map( ( [ style ] ) => `\t\t'${ style }' => '${ name }',\n` ).join( '' ) );
		console.log( `TUMBLR_ADDED ${ name }: give ${ behaviour.block } the class ${ styles.map( ( [ style ] ) => `is-style-${ style }` ).join( ' or ' ) }, in its attributes and its HTML${ own ? `. The style is registered. Write its CSS in assets/css/blocks/${ file }, where ${ selector } is waiting${ flags.style ? '' : `, and its script in assets/js/${ name }.js, which does nothing yet` }${ behaviour.block === 'core/button' ? '. On a button the class is on the wrapper: the link or button itself is .wp-block-button__link inside it' : '' }` : '' }` );
	}
	// One column of arrows in each list, as WordPress's coding standard has it.
	php = php.replace( /(\$scripts = array\(\n)([\s\S]*?)(\t\);)/, ( _, start, rows, end ) => {
		const pairs = [ ...rows.matchAll( /'([\w-]+)'\s*=>\s*'([\w-]+)'/g ) ];
		const longest = Math.max( 0, ...pairs.map( ( [ , key ] ) => key.length ) );
		return start + pairs.map( ( [ , key, value ] ) => `\t\t'${ key }'${ ' '.repeat( longest - key.length ) } => '${ value }',\n` ).join( '' ) + end;
	} );
	writeFileSync( path, php );
}

const BLOCKS = 'a8cteam51/special-projects-blocks-monorepo';

/** Where Playground gets a plugin from, by the short name that --plugins takes. */
async function pluginSource( name ) {
	const [ owner, repo ] = name.split( '/' );
	if ( ! repo ) {
		return { resource: 'wordpress.org/plugins', slug: name };
	}
	if ( owner !== 'blocks' ) {
		return { resource: 'url', url: `https://github.com/${ name }/releases/latest/download/${ repo }.zip` };
	}
	for ( let page = 1; page < 4; page++ ) {
		const response = await request( `https://api.github.com/repos/${ BLOCKS }/releases?per_page=100&page=${ page }` );
		const releases = response.ok ? await response.json() : fail( `GitHub answered ${ response.status } for the releases of ${ BLOCKS }` );
		const asset = releases.filter( ( { tag_name: tag } ) => tag.startsWith( `${ repo }@` ) ).flatMap( ( { assets } ) => assets ).find( ( item ) => item.name === `${ repo }.zip` );
		if ( asset ) {
			return { resource: 'url', url: asset.browser_download_url };
		}
	}
	return fail( `${ BLOCKS } has no release of ${ repo }` );
}

async function serve() {
	const facts = readFacts();
	const out = resolve( flags.out );
	const blueprint = join( out, 'blueprint.json' );
	// The site gets a logo only where the theme shows the blog's avatar, as a picture or from its CSS. The icon in the head is not one.
	const logo = [ 'index', 'single' ].some( ( view ) => /avatar(-\d+x\d+)?\.png/.test( readFileSync( join( out, 'original', `${ view }.html` ), 'utf8' ).replace( /<(?:link|meta)\b[^>]*>|<ol class="notes">[\s\S]*?<\/ol>/gi, '' ) ) ) ? 1 : 0;
	// Installed and switched off: check switches them on for a second look, and off again.
	const names = [ ...new Set( [ ...facts.plugins ?? [], ...flags.plugins.split( ',' ).filter( Boolean ) ] ) ];
	const plugins = ( await Promise.all( names.map( pluginSource ) ) ).map( ( pluginData ) => ( { step: 'installPlugin', pluginData, options: { activate: false } } ) );
	// In development mode WordPress sees a pattern that is added while the site runs. Jetpack is offline: what needs a
	// WordPress.com connection is not there.
	plugins.unshift( { step: 'defineWpConfigConsts', consts: { WP_DEVELOPMENT_MODE: 'theme', ...( names.includes( 'jetpack' ) && { JETPACK_DEV_DEBUG: true } ) } } );
	if ( names.includes( 'jetpack' ) ) {
		// A new install has no module on until it is connected.
		plugins.push( { step: 'runPHP', code: "<?php require_once '/wordpress/wp-load.php'; update_option( 'jetpack_active_modules', array( 'blocks', 'contact-form' ) );" } );
	}
	writeFileSync( blueprint, JSON.stringify( { steps: [ ...plugins, { step: 'runPHP', code: readFileSync( join( ROOT, 'scripts/seed.php' ), 'utf8' ).replaceAll( '__SLUG__', facts.slug ).replaceAll( '__PER_PAGE__', POSTS_PER_PAGE ).replaceAll( '__LOGO__', logo ) } ] } ) );
	const server = [ 'server', `--port=${ flags.port }`, `--blueprint=${ blueprint }`, '--mount-dir', facts.theme, `/wordpress/wp-content/themes/${ facts.slug }`, '--mount-dir', join( out, 'sample' ), '/wordpress/wp-content/uploads/sample' ];
	// Several npx launches at once break each other: PLAYGROUND_CLI names an installed wp-playground-cli to run instead.
	// Socket Firewall screens the download where it is installed.
	const line = process.env.PLAYGROUND_CLI ? [ process.env.PLAYGROUND_CLI, ...server ] : [ ...( spawnSync( 'sfw', [ '--version' ] ).error ? [] : [ 'sfw' ] ), 'npx', '-y', PLAYGROUND, ...server ];
	// It downloads WordPress as it starts. One dropped connection ends it, so it gets three tries.
	let site, stopping = false;
	const start = ( tries ) => {
		const began = Date.now();
		site = spawn( line[ 0 ], line.slice( 1 ), { stdio: 'inherit' } ).on( 'exit', ( code ) => {
			if ( ! code || stopping || tries === 3 || Date.now() - began > 120000 ) {
				process.exit( code ?? 1 );
			}
			console.log( `TUMBLR_SERVE it stopped while starting. Try ${ tries + 1 } of 3` );
			setTimeout( start, 2000, tries + 1 );
		} );
	};
	start( 1 );
	// A stop meant for this script alone would leave the site running without it, and sfw passes no signal on.
	const family = ( pid ) => [ pid, ...spawnSync( 'pgrep', [ '-P', pid ], { encoding: 'utf8' } ).stdout.split( '\n' ).filter( Boolean ).flatMap( family ) ];
	for ( const signal of [ 'SIGINT', 'SIGTERM', 'SIGHUP' ] ) {
		process.on( signal, () => {
			stopping = true;
			for ( const pid of family( site.pid ) ) {
				try {
					process.kill( pid, 'SIGTERM' );
				} catch { /* gone already */ }
			}
		} );
	}
}

/* ---------------------------------------------------------------- check */

const CHROMES = [ process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser' ];
const sleep = ( time ) => new Promise( ( done ) => setTimeout( done, time ) );

/** Waits for a promise, but no longer than this. A timer left running would keep the command open after its work. */
async function atMost( time, promise ) {
	let timer;
	await Promise.race( [ promise, new Promise( ( done ) => {
		timer = setTimeout( done, time );
	} ) ] );
	clearTimeout( timer );
}

async function openChrome() {
	const binary = CHROMES.find( ( path ) => path && existsSync( path ) ) ?? fail( 'no Chrome found: set CHROME_PATH' );
	const profile = mkdtempSync( join( tmpdir(), 'tumblr-chrome-' ) );
	const chrome = spawn( binary, [ '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${ profile }`, '--hide-scrollbars', '--no-first-run', 'about:blank' ], { stdio: 'ignore' } );
	// A command that fails leaves no browser behind.
	const stop = () => chrome.kill();
	process.on( 'exit', stop );
	const portFile = join( profile, 'DevToolsActivePort' );
	for ( let tries = 0; tries < 100 && ! existsSync( portFile ); tries++ ) {
		await sleep( 100 );
	}
	const [ port ] = readFileSync( portFile, 'utf8' ).split( '\n' );
	const [ target ] = ( await ( await fetch( `http://127.0.0.1:${ port }/json` ) ).json() ).filter( ( item ) => item.type === 'page' );
	const socket = new WebSocket( target.webSocketDebuggerUrl );
	await new Promise( ( done ) => socket.addEventListener( 'open', done, { once: true } ) );
	const waiting = new Map(), events = new Map();
	let id = 0;
	socket.addEventListener( 'message', ( { data } ) => {
		const message = JSON.parse( data );
		if ( message.id ) {
			const { done, stop } = waiting.get( message.id );
			waiting.delete( message.id );
			message.error ? stop( new Error( message.error.message ) ) : done( message.result );
		} else {
			events.get( message.method )?.( message.params );
		}
	} );
	const send = ( method, params = {} ) => new Promise( ( done, stop ) => {
		waiting.set( ++id, { done, stop } );
		socket.send( JSON.stringify( { id, method, params } ) );
	} );
	await send( 'Page.enable' );
	await send( 'Runtime.enable' );
	// macOS may open a link from another app in this browser, in a tab before this one. A page behind a tab paints nothing.
	await send( 'Emulation.setFocusEmulationEnabled', { enabled: true } );
	// What fades in would be caught halfway.
	await send( 'Emulation.setEmulatedMedia', { features: [ { name: 'prefers-reduced-motion', value: 'reduce' } ] } );
	// An old script may ask something in a dialog, which would stop everything.
	events.set( 'Page.javascriptDialogOpening', () => send( 'Page.handleJavaScriptDialog', { accept: false } ) );
	const errors = new Set();
	events.set( 'Runtime.exceptionThrown', ( { exceptionDetails } ) => errors.add( ( exceptionDetails.exception?.description ?? exceptionDetails.text ).split( '\n' )[ 0 ].slice( 0, 160 ) ) );
	return {
		send, errors,
		async go( url ) {
			errors.clear();
			const loaded = new Promise( ( done ) => events.set( 'Page.loadEventFired', done ) );
			await send( 'Page.navigate', { url } );
			await atMost( 30000, loaded );
			await this.run( 'document.fonts.ready.then( () => true )' );
			// The original's scripts fade things in and lay them out once the images are there.
			await sleep( url.startsWith( 'file:' ) ? 1500 : 400 );
		},
		async run( expression ) {
			const { result, exceptionDetails } = await send( 'Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true } );
			if ( exceptionDetails ) {
				throw new Error( exceptionDetails.exception?.description ?? exceptionDetails.text );
			}
			return result.value;
		},
		width: ( width ) => send( 'Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false } ),
		/** Loads every image: WordPress loads those below the first screen lazily, and until then they have no height. */
		async pictures() {
			await this.run( `[ ...document.images ].forEach( ( image ) => { image.loading = 'eager'; image.decoding = 'sync'; } )` );
			for ( let tries = 0; tries < 40 && ! ( await this.run( `[ ...document.images ].every( ( image ) => image.complete )` ) ); tries++ ) {
				await sleep( 250 );
			}
			await this.run( `Promise.allSettled( [ ...document.images ].map( ( image ) => image.decode() ) ).then( () => new Promise( ( done ) => requestAnimationFrame( () => requestAnimationFrame( () => done( true ) ) ) ) )` );
		},
		async shoot( file, width, tall = 7000 ) {
			await this.pictures();
			// A fixed background covers the first screen alone in a picture of the whole page. One that is sized to the screen stays.
			await this.run( `[ document.documentElement, document.body ].forEach( ( element ) => { if ( ! /cover|contain/.test( getComputedStyle( element ).backgroundSize ) ) element.style.backgroundAttachment = 'scroll'; } )` );
			const height = Math.min( tall, await this.run( 'document.documentElement.scrollHeight' ) );
			const { data } = await send( 'Page.captureScreenshot', { captureBeyondViewport: true, clip: { x: 0, y: 0, width, height, scale: 1 } } );
			writeFileSync( file, Buffer.from( data, 'base64' ) );
		},
		async close() {
			const gone = new Promise( ( done ) => chrome.on( 'exit', done ) );
			await Promise.race( [ gone, send( 'Browser.close' ) ] );
			await atMost( 3000, gone );
			stop();
			process.off( 'exit', stop );
			rmSync( profile, { recursive: true, force: true, maxRetries: 5 } );
		},
	};
}

/** What the original's CSS computes to: the box and type of the first two visible elements of each selector. */
async function measure() {
	readFacts();
	if ( flags.only ) {
		fail( 'measure reads one view: --view single' );
	}
	const chrome = await openChrome();
	try {
		for ( const width of [ 1200, 390 ] ) {
			await chrome.width( width );
			await chrome.go( flags.theme ? `http://127.0.0.1:${ flags.port }${ VIEWS[ flags.view ] }` : pathToFileURL( join( resolve( flags.out ), 'original', `${ flags.view }.html` ) ).href );
			console.log( `\n== ${ flags.view } of the ${ flags.theme ? 'block theme' : 'original' } at ${ width }: left,top width x height` );
			if ( ! flags.theme ) {
				( await readHidden( chrome ) ).forEach( ( line ) => console.log( line ) );
			}
			console.log( await chrome.run( `${ JSON.stringify( inputs ) }.flatMap( ( selector ) => [ ...document.querySelectorAll( selector ) ].filter( ( element ) => element.getClientRects().length ).slice( 0, 3 ).map( ( element, index, { length } ) => {
				const box = element.getBoundingClientRect(), style = getComputedStyle( element );
				const set = ( name, empty ) => empty.test( style[ name ] ) ? '' : '; ' + name + ' ' + style[ name ];
				return selector + ( length > 1 ? ' #' + ( index + 1 ) : '' ) + ': ' + [ box.left, box.top + scrollY ].map( Math.round ) + ' ' + Math.round( box.width ) + 'x' + Math.round( box.height ) + '; ' + [ style.fontWeight, style.fontSize + '/' + style.lineHeight, style.fontFamily.split( ',' )[ 0 ], style.color ].join( ' ' )
					+ set( 'margin', /^0px$/ ) + set( 'padding', /^0px$/ ) + set( 'backgroundColor', /, 0\\)$/ ) + set( 'borderTop', /^0px/ ) + set( 'borderBottom', /^0px/ ) + set( 'borderLeft', /^0px/ ) + set( 'borderRadius', /^0px$/ ) + set( 'textAlign', /^(start|left)$/ ) + set( 'letterSpacing', /^normal$/ ) + set( 'textTransform', /^none$/ ) + set( 'display', /^(block|inline)$/ ) + set( 'gap', /^normal$/ );
			} ) ).join( '\\n' )` ) );
		}
	} finally {
		await chrome.close();
	}
}

// The first visible element that holds each piece of text, with where it stands and how it is set.
const MEASURE = `( () => {
	const found = {}, all = [];
	const walker = document.createTreeWalker( document.body, NodeFilter.SHOW_TEXT );
	while ( walker.nextNode() ) {
		const text = walker.currentNode.textContent.trim().replace( /\\s+/g, ' ' ).replace( /^[^\\p{L}\\p{N}]+|[^\\p{L}\\p{N}]+$/gu, '' ).toLowerCase().replace( /(\\d+) notes?$/, ( _, count ) => count + ( count === '1' ? ' comment' : ' comments' ) ).slice( 0, 40 );
		const element = walker.currentNode.parentElement;
		const range = document.createRange();
		range.selectNodeContents( walker.currentNode );
		const box = range.getClientRects()[ 0 ];
		if ( box && element.checkVisibility( { opacityProperty: true, visibilityProperty: true } ) ) all.push( walker.currentNode.textContent );
		// Tumblr's list of notes became WordPress's comments, which look their own way.
		if ( text.length < 3 || text in found || element.closest( '.notes' ) || ! box || box.width < 2 || ! element.checkVisibility( { opacityProperty: true, visibilityProperty: true } ) ) continue;
		const style = getComputedStyle( element );
		let block = element;
		while ( getComputedStyle( block ).display === 'inline' ) block = block.parentElement;
		const around = block.getBoundingClientRect();
		found[ text ] = { block: [ Math.round( around.left ), Math.round( around.right ) ], x: Math.round( box.left ), right: Math.round( box.right ), y: Math.round( box.top + box.height / 2 + scrollY ), size: style.fontSize, weight: style.fontWeight, style: style.fontStyle, color: style.color, family: style.fontFamily.split( ',' )[ 0 ].replace( /['"]/g, '' ), transform: style.textTransform };
	}
	// What stands in a closed menu, the pictures in view, and every word there is.
	const shows = ( element ) => element.checkVisibility( { opacityProperty: true, visibilityProperty: true } );
	const shut = [ ...document.querySelectorAll( 'a, button, summary, li, label' ) ].filter( ( element ) => ! shows( element ) && ! element.querySelector( 'a, button, li, label' ) ).map( ( element ) => element.textContent.trim().replace( /\\s+/g, ' ' ) ).filter( ( text ) => text.length > 1 && text.length < 41 );
	const pictures = [ ...document.querySelectorAll( '*' ) ].filter( ( element ) => shows( element ) && element.getBoundingClientRect().width > 1 ).flatMap( ( element ) => [ element.currentSrc ?? '', ...[ '', '::before', '::after' ].flatMap( ( part ) => { const style = getComputedStyle( element, part ); return [ ...( style.backgroundImage + style.borderImageSource ).matchAll( /url\\("([^"]+)"/g ) ].map( ( [ , address ] ) => address ); } ) ] ).filter( ( address ) => address.includes( '/images/' ) ).map( ( address ) => address.split( '/' ).pop() );
	const words = [ ...document.body.querySelectorAll( 'script, style, noscript' ) ].reduce( ( text, element ) => text.replace( element.textContent, ' ' ), document.body.textContent ).toLowerCase().replace( /[^\\p{L}\\p{N}]+/gu, '' );
	// What has no text to find it by: players, the search field and pictures, as much of each as shows. The same file has the same name on both sides.
	const boxes = {};
	for ( const element of document.querySelectorAll( 'img, audio, video, input' ) ) {
		const name = element.matches( 'audio' ) ? 'the audio player' : element.matches( 'video' ) ? 'the video' : element.matches( '[type=search], [name=q], [name=s]' ) ? 'the search field' : element.matches( 'img' ) && 'the picture ' + ( element.currentSrc || element.src ).split( /[?#]/ )[ 0 ].split( '/' ).pop().replace( /(-\\d+x\\d+|-scaled)?\\.\\w+$/, '' );
		// The avatars in Tumblr's list of notes would stand in for the blog's own.
		if ( ! name || ! shows( element ) || element.closest( '.notes' ) ) continue;
		let { left, right, top, bottom } = element.getBoundingClientRect();
		const cut = left < -1 || right > innerWidth + 1;
		for ( let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement ) {
			if ( getComputedStyle( parent ).overflow === 'visible' ) continue;
			const edge = parent.getBoundingClientRect();
			left = Math.max( left, edge.left ); right = Math.min( right, edge.right ); top = Math.max( top, edge.top ); bottom = Math.min( bottom, edge.bottom );
		}
		if ( right - left < 8 || bottom - top < 8 ) continue;
		let key = name;
		for ( let count = 2; key in boxes; count++ ) key = name + ' #' + count;
		boxes[ key ] = { x: Math.round( left ), y: Math.round( top + scrollY ), width: Math.round( right - left ), height: Math.round( bottom - top ), cut };
	}
	const comments = document.querySelector( '.wp-block-comments' )?.getBoundingClientRect();
	// Where the text of a page stands, and the search field of 404.html. The groups around them may be wider.
	const column = document.querySelector( 'main .wp-block-post-content > p, main .wp-block-search' )?.getBoundingClientRect();
	return { found, boxes, column: column && { x: Math.round( column.left ), width: Math.round( column.width ) }, comments: comments ? Math.round( comments.bottom + scrollY ) : 0, shut: [ ...new Set( shut ) ], pictures: [ ...new Set( pictures ) ], words, all: all.join( ' ' ).toLowerCase().replace( /\\s+/g, ' ' ).replace( /(\\d+) notes?\\b/g, ( _, count ) => count + ( count === '1' ? ' comment' : ' comments' ) ).replace( /[^\\p{L}\\p{N}]+/gu, '' ), overflow: document.documentElement.scrollWidth - innerWidth, height: document.documentElement.scrollHeight };
} )()`;

/** Sample text of the original that no visitor could see without the theme's scripts, by what hides it. */
const HIDDEN = `( () => {
	const causes = {};
	const walker = document.createTreeWalker( document.body, NodeFilter.SHOW_TEXT );
	while ( walker.nextNode() ) {
		if ( ! /^\\s*(A sample|The caption of|The opening paragraph|A garden is|What the link)/.test( walker.currentNode.textContent ) ) continue;
		for ( let element = walker.currentNode.parentElement; element; element = element.parentElement ) {
			const style = getComputedStyle( element );
			const why = style.display === 'none' ? 'display: none' : style.opacity === '0' ? 'opacity: 0' : style.visibility === 'hidden' && getComputedStyle( element.parentElement ).visibility !== 'hidden' ? 'visibility: hidden' : '';
			if ( why ) {
				const name = element.tagName.toLowerCase() + ( element.id && '#' + element.id ) + [ ...element.classList ].slice( 0, 3 ).map( ( item ) => '.' + item ).join( '' );
				causes[ name + ' { ' + why + ' }' ] = ( causes[ name + ' { ' + why + ' }' ] ?? 0 ) + 1;
				break;
			}
		}
	}
	return causes;
} )()`;

async function readHidden( chrome ) {
	const causes = Object.entries( await chrome.run( HIDDEN ) );
	return [
		...( chrome.errors.size ? [ `   script errors in the original: ${ [ ...chrome.errors ].join( '; ' ) }` ] : [] ),
		...( causes.length ? [ `   HIDDEN in the original, waiting for a script or a pointer: ${ causes.map( ( [ cause, count ] ) => `${ cause } x${ count }` ).join( ', ' ) }. If a script shows it on load, run prepare again with --css to do the same.` ] : [] ),
	];
}

/**
 * The original at one width: what is on it, and its picture. It does not change from one check to the next, so it is
 * opened once.
 */
async function capture( chrome, out, view, width ) {
	const page = join( out, 'original', `${ view }.html` ), file = join( out, 'original/captures', `${ view }-${ width }` );
	const key = createHash( 'sha1' ).update( readFileSync( page ) ).update( MEASURE + HIDDEN ).digest( 'hex' );
	const kept = existsSync( `${ file }.json` ) && JSON.parse( readFileSync( `${ file }.json`, 'utf8' ) );
	if ( kept?.key === key ) {
		return kept;
	}
	mkdirSync( dirname( file ), { recursive: true } );
	await chrome.width( width );
	await chrome.go( pathToFileURL( page ).href );
	await chrome.pictures();
	const side = { key, ...await chrome.run( MEASURE ), hidden: width === 1200 && [ 'index', 'single' ].includes( view ) ? await readHidden( chrome ) : [] };
	if ( width > 320 ) {
		await chrome.shoot( `${ file }.png`, width );
	}
	writeFileSync( `${ file }.json`, JSON.stringify( side ) );
	return side;
}

/** Runs the jobs in several browsers at once, and returns what each one gave. */
async function together( jobs ) {
	const browsers = await Promise.all( Array.from( { length: Math.min( 5, jobs.length ) }, openChrome ) );
	const done = [];
	let next = 0;
	try {
		await Promise.all( browsers.map( async ( chrome ) => {
			while ( next < jobs.length ) {
				const job = next++;
				done[ job ] = await jobs[ job ]( chrome );
			}
		} ) );
	} finally {
		await Promise.all( browsers.map( ( chrome ) => chrome.close() ) );
	}
	return done;
}

const letters = ( text ) => text.replace( /<[^>]*>/g, '' ).toLowerCase().replace( /[^\p{L}\p{N}]+/gu, '' );

/** What the sample posts say. A theme that loses any of it hides what people wrote. */
const WORDS = letters( JSON.stringify( sample.posts ) );
const isContent = ( text ) => letters( text ).length > 10 && WORDS.includes( letters( text ) );

/**
 * What is not where the original has it, or set differently: a line for each text, and apart from those what a person
 * would notice, with how much of it there is.
 */
function differences( original, theme, width ) {
	const lines = [], seen = [];
	const notice = ( name, amount, what ) => seen.push( { name, amount: Math.abs( amount ), what } );
	const sideways = ( name, move ) => Math.abs( move ) >= 15 && notice( name, move, `${ Math.abs( move ) }px too far ${ move > 0 ? 'right' : 'left' }` );
	const isThere = ( text ) => theme.found[ text ] || theme.all.includes( text.replace( /[^\p{L}\p{N}]+/gu, '' ) );
	const dropped = Object.keys( original.found ).filter( ( text ) => ! isThere( text ) ).map( ( text ) => original.found[ text ].y );
	// What runs out of the window is a fault of the original, and nothing beside or under it has a place to copy.
	const faults = Object.values( original.boxes ).filter( ( { cut } ) => cut ).map( ( { y } ) => y );
	// Posts that the original shows nothing of, such as photosets in a theme with no block for them.
	const added = Object.keys( theme.found ).filter( ( text ) => isContent( text ) && ! original.found[ text ] && ! original.all.includes( letters( text ) ) ).map( ( text ) => theme.found[ text ].y );
	let drift = 0, above;
	// A column that moved as a whole is one difference, not one for every line in it. Centred lines are a pixel or two off.
	const moves = Object.keys( original.found ).filter( ( text ) => theme.found[ text ] ).map( ( text ) => theme.found[ text ].x - original.found[ text ].x ).sort( ( one, two ) => one - two );
	const middle = moves[ Math.floor( moves.length / 2 ) ];
	const usual = moves.filter( ( move ) => Math.abs( move - middle ) <= 2 ).length > moves.length / 2 ? middle : 0;
	if ( Math.abs( usual ) > 3 ) {
		lines.push( `most of the text: ${ usual > 0 ? '+' : '' }${ usual }px sideways, left out below` );
		sideways( 'most of the text', usual );
	}
	for ( const [ text, from ] of Object.entries( original.found ) ) {
		const to = theme.found[ text ];
		// Text that one side splits into spans or blocks and the other does not is still there.
		if ( ! to && isThere( text ) ) {
			continue;
		}
		if ( ! to ) {
			lines.push( `"${ text }": not on the page` );
			// Left out by the map, worded by WordPress, or a date: the words around one are what counts.
			const expected = /^(powered by|tumblr)\b|a short sample comment|and a reply that runs on/.test( text );
			const dated = /\d/.test( text ) && text.split( /\d+(?:st|nd|rd|th)?|\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b[ap]m\b/ ).every( ( words ) => theme.all.includes( words.replace( /[^\p{L}\p{N}]+/gu, '' ) ) );
			if ( ! expected && ! dated ) {
				notice( `"${ text }"`, 1000, 'not on the page' );
			}
			above = undefined;
			continue;
		}
		const changed = [];
		const offset = to.y - from.y, gap = offset - drift;
		if ( Math.abs( gap ) > 3 ) {
			changed.push( `${ gap > 0 ? '+' : '' }${ gap }px below what is above it` );
		}
		// Under something that was dropped, or under WordPress's comments, the distance says nothing.
		if ( Math.abs( gap ) >= 20 && above && ! ( above.to.y < theme.comments && to.y > theme.comments ) && ! faults.some( ( y ) => y > above.from.y && y < from.y ) && ! added.some( ( y ) => ( y > above.to.y ) !== ( y > to.y ) ) ) {
			notice( `"${ text }"`, gap, `${ Math.abs( gap ) }px too ${ gap > 0 ? 'far below' : 'close to' } what is above it` );
		}
		drift = offset;
		above = { from, to };
		if ( Math.abs( to.x - from.x - usual ) > 3 ) {
			changed.push( `x ${ from.x + usual } -> ${ to.x }` );
			if ( ! dropped.some( ( y ) => Math.abs( y - from.y ) < 9 ) ) {
				// Text set to the right or to the middle may begin elsewhere and still stand where it did.
				const left = to.x - from.x - usual, right = to.right - from.right - usual;
				sideways( `"${ text }"`, [ left, right, Math.round( ( left + right ) / 2 ) ].reduce( ( least, move ) => Math.abs( move ) < Math.abs( least ) ? move : least ) );
			}
		}
		const size = parseFloat( to.size ) / parseFloat( from.size );
		if ( size > 1.15 || size < 0.85 ) {
			notice( `"${ text }"`, 40, `${ to.size } text, where the original has ${ from.size }` );
		}
		const [ was, is ] = [ from.color, to.color ].map( ( color ) => color.match( /[\d.]+/g ).map( Number ) );
		if ( Math.hypot( ...[ 0, 1, 2 ].map( ( part ) => was[ part ] - is[ part ] ) ) > 60 ) {
			notice( `"${ text }"`, 40, `${ to.color }, where the original has ${ from.color }` );
		}
		for ( const key of [ 'size', 'weight', 'style', 'color', 'family', 'transform' ] ) {
			if ( key === 'family' && `font ${ from.family }`.toLowerCase() === to.family?.toLowerCase() ) {
				continue;
			}
			if ( key === 'size' ? Math.abs( parseFloat( from.size ) - parseFloat( to.size ) ) >= 0.5 : from[ key ] !== to[ key ] ) {
				changed.push( `${ key } ${ from[ key ] } -> ${ to[ key ] }` );
			}
		}
		if ( changed.length ) {
			lines.push( `"${ text }": ${ changed.join( '; ' ) }` );
		}
	}
	for ( const [ name, from ] of Object.entries( original.boxes ) ) {
		const to = theme.boxes[ name ];
		// How far it runs out is a fault of the original, and a wrapper may clip it right at the edge. That it fills the window up to that edge is how it looks.
		if ( to && from.cut && from.x < width && from.x + from.width > 0 ) {
			const short = Math.max( from.x <= 1 ? to.x : 0, from.x + from.width >= width - 1 ? width - to.x - to.width : 0 );
			if ( short >= 15 ) {
				notice( name, short, `${ short }px short of the edge of the window, where the original runs up to it` );
			}
		}
		if ( ! to || faults.some( ( y ) => Math.abs( y - from.y ) < 9 ) ) {
			continue;
		}
		const sizes = [ [ to.width - from.width, 'wide', 'narrow' ], [ to.height - from.height, 'tall', 'short' ] ].filter( ( [ change ] ) => Math.abs( change ) >= 15 );
		if ( sizes.length ) {
			notice( name, Math.max( ...sizes.map( ( [ change ] ) => Math.abs( change ) ) ), `${ sizes.map( ( [ change, more, less ] ) => `${ Math.abs( change ) }px too ${ change > 0 ? more : less }` ).join( ' and ' ) } (${ to.width }x${ to.height }, the original ${ from.width }x${ from.height })` );
		} else {
			sideways( name, to.x - from.x - usual );
		}
	}
	return { lines, seen };
}

/** What the original has and the theme has nowhere: pictures in view, and the items of closed menus. */
function missing( original, theme, facts, out ) {
	const bytes = ( file ) => readFileSync( file ).toString( 'base64' );
	const folder = join( facts.theme, 'assets/images' );
	const held = existsSync( folder ) ? readdirSync( folder, { recursive: true, withFileTypes: true } ).filter( ( file ) => file.isFile() ).map( ( file ) => bytes( join( file.parentPath, file.name ) ) ) : [];
	const cut = existsSync( join( out, 'cropped.txt' ) ) ? readFileSync( join( out, 'cropped.txt' ), 'utf8' ).split( '\n' ) : [];
	const pictures = original.pictures.filter( ( name ) => existsSync( join( out, 'images', name ) ) && ! cut.includes( name ) && ! held.includes( bytes( join( out, 'images', name ) ) ) );
	const items = original.shut.filter( ( text ) => ! theme.words.includes( text.toLowerCase().replace( /[^\p{L}\p{N}]+/gu, '' ) ) );
	return [
		...( pictures.length ? [ `   pictures of the original that the theme does not have: ${ pictures.map( ( name ) => join( out, 'images', name ) ).join( ', ' ) }` ] : [] ),
		...( items.length ? [ `   hidden in the original until something is pressed, and nowhere in the theme: ${ items.slice( 0, 30 ).map( ( text ) => `"${ text }"` ).join( ', ' ) }` ] : [] ),
	];
}

/** Copies the pictures that the theme names, and does not have yet, from those that prepare downloaded. */
function takePictures( theme, out ) {
	const files = readdirSync( theme, { recursive: true } ).filter( ( name ) => /\.(php|css|html|json)$/.test( name ) );
	for ( const [ , name ] of files.map( ( file ) => readFileSync( join( theme, file ), 'utf8' ) ).join( '\n' ).matchAll( /images\/([\w.-]+\.(?:png|jpe?g|gif|svg|webp))/gi ) ) {
		const from = join( out, 'images', name ), to = join( theme, 'assets/images', name );
		if ( existsSync( from ) && ! existsSync( to ) ) {
			mkdirSync( dirname( to ), { recursive: true } );
			cpSync( from, to );
			console.log( `copied images/${ name } into the theme, which names it` );
		}
	}
}

/** The rules of block-rules.md that can be read from the files. */
function lint( theme ) {
	const problems = [];
	const read = ( file ) => readFileSync( join( theme, file ), 'utf8' );
	const files = readdirSync( theme, { recursive: true } );
	const functions = read( 'functions.php' );
	const code = files.filter( ( name ) => /\.(php|css|html|json|js)$/.test( name ) ).map( read ).join( '\n' );
	for ( const file of files.filter( ( name ) => /^assets\/(fonts|images|icons|js)\/.+\.\w+$/.test( name ) ) ) {
		// A pattern may build the name of a picture from parts.
		const built = /^assets\/images\//.test( file ) && new RegExp( `['"/]${ basename( file ).replace( /\.\w+$/, '' ).replace( /[.*+?^${}()|[\]\\]/g, '\\$&' ) }['"]` ).test( code );
		if ( ! built && ! code.includes( basename( file ) ) && ! ( file.startsWith( 'assets/js/' ) && functions.includes( `'${ basename( file, '.js' ) }'` ) ) ) {
			problems.push( `${ file } is not used: delete it` );
		}
		if ( /\.js$/.test( file ) && /\bjQuery\b|\$\(|innerHTML|\beval\(|https?:\/\/(?!www\.w3\.org)/.test( read( file ) ) ) {
			problems.push( `${ file } has jQuery, innerHTML, eval or another site's address: write it in plain JavaScript on the DOM` );
		}
	}
	for ( const file of files.filter( ( name ) => name.endsWith( '.css' ) ) ) {
		for ( const [ , address ] of read( file ).matchAll( /url\(\s*["']?(?!data:|https?:|#)([^"')?#]+)/g ) ) {
			if ( ! existsSync( join( theme, dirname( file ), address ) ) ) {
				problems.push( `${ file } names ${ address }, which is not there` );
			}
		}
	}
	for ( const file of files.filter( ( name ) => /^styles\/blocks\/.*\.json$/.test( name ) && read( name ).includes( 'file:' ) ) ) {
		problems.push( `${ file } has a file: address, which WordPress resolves in theme.json alone: put the picture in the block's stylesheet` );
	}
	const styles = files.filter( ( name ) => /^styles\/blocks\/.*\.json$/.test( name ) ).map( ( name ) => JSON.parse( read( name ) ).slug );
	const css = ( file ) => read( file ).replace( /\/\*[\s\S]*?\*\//g, '' );
	for ( const file of files.filter( ( name ) => /^(templates|parts|patterns)\/.*\.(html|php)$/.test( name ) ) ) {
		const markup = read( file );
		const report = ( message ) => problems.push( `${ file }: ${ message }` );
		if ( ! markup.includes( '<!-- wp:' ) ) {
			report( 'holds no block' );
		}
		for ( const [ , slug ] of markup.matchAll( /wp:template-part \{[^}]*"slug":"([\w-]+)"/g ) ) {
			if ( ! files.includes( `parts/${ slug }.html` ) ) {
				report( `names the part ${ slug }, which is not in parts/` );
			}
		}
		if ( file === 'templates/front-page.html' ) {
			report( 'the front page is a setting, not a template' );
		}
		if ( /<!--(?!\s*\/?wp:)/.test( markup ) ) {
			report( 'has an HTML comment that is no block delimiter' );
		}
		for ( const [ , block, json ] of markup.matchAll( /<!--\s+wp:([\w\/-]+)(?:\s+(\{[\s\S]*?\}))?\s+\/?-->/g ) ) {
			let attributes = {};
			try {
				attributes = JSON.parse( json ?? '{}' );
			} catch {
				report( `${ block } has attributes that are not JSON: ${ json.slice( 0, 80 ) }` );
			}
			if ( block === 'group' && ! attributes.metadata?.name ) {
				report( `a group has no name: ${ ( json ?? '' ).slice( 0, 80 ) }` );
			}
			if ( block === 'post-content' && attributes.layout?.type !== 'constrained' ) {
				report( 'post content has no constrained layout' );
			}
			if ( attributes.layout?.selfStretch || attributes.layout?.flexSize ) {
				report( `${ block } has selfStretch or flexSize in layout, where it prints nothing: it goes in style.layout` );
			}
			for ( const state of [ '@mobile', '@tablet' ] ) {
				const keys = Object.keys( attributes.style?.[ state ] ?? {} ).filter( ( key ) => ! [ 'spacing', 'typography', 'color', 'border', 'dimensions', 'layout', 'position', 'shadow', 'background', 'elements', 'columns', 'css' ].includes( key ) );
				if ( keys.length ) {
					report( `${ block } has ${ keys.join( ', ' ) } directly under style["${ state }"], where it prints nothing: write it as at the top of style, { "spacing": { "padding": … } }` );
				}
			}
			for ( const name of ( attributes.className ?? '' ).split( /\s+/ ).filter( ( item ) => item && item !== 'screen-reader-text' ) ) {
				if ( ! name.startsWith( 'is-style-' ) || ! ( styles.includes( name.slice( 9 ) ) || functions.includes( `'${ name.slice( 9 ) }'` ) || [ 'default', 'outline', 'fill', 'plain', 'rounded', 'logos-only', 'pill-shape', 'wide', 'dots', 'stripes' ].includes( name.slice( 9 ) ) ) ) {
					report( `${ block } has the class ${ name }, which is no registered block style` );
				}
			}
		}
	}
	for ( const file of files.filter( ( name ) => name.endsWith( '.css' ) ) ) {
		if ( file !== 'style.css' && ! ( /^assets\/css\/blocks\/[\w-]+\.css$/.test( file ) && functions.includes( basename( file ) ) ) ) {
			problems.push( `${ file }: block CSS is assets/css/blocks/<block>.css, listed in functions.php` );
		}
	}
	if ( /\.(wp-block-|is-style-)/.test( css( 'style.css' ).replace( /\.wp-block-template-part/g, '' ) ) ) {
		problems.push( 'style.css: holds a rule for a block, which goes in that block\'s stylesheet' );
	}
	for ( const file of files.filter( ( name ) => /\.(css|json|html)$/.test( name ) ) ) {
		for ( const [ value ] of ( file.endsWith( '.css' ) ? css( file ) : read( file ) ).matchAll( /(?<![\w.])-?\d*\.\d+px\b/g ) ) {
			problems.push( `${ file }: ${ value } is not a whole pixel` );
		}
	}
	const { settings } = JSON.parse( read( 'theme.json' ) );
	for ( const { slug } of [ ...( settings.color?.palette ?? [] ).filter( ( item ) => [ 'text', 'link', 'border' ].includes( item.slug ) ), ...( settings.typography?.fontSizes ?? [] ).filter( ( item ) => item.slug === 'custom' ) ] ) {
		problems.push( `theme.json: the preset slug ${ slug } collides with a core class` );
	}
	for ( const { name, fontFamily, fontFace } of settings.typography?.fontFamilies ?? [] ) {
		if ( fontFace?.some( ( face ) => /^["']?\d/.test( face.fontFamily ) ) ) {
			problems.push( `theme.json: the font family ${ name } starts with a digit, and WordPress prints it without quotes, so it never loads. Give it another name in fontFace and fontFamily (${ fontFamily })` );
		}
	}
	return problems;
}

async function openEditor( chrome, site ) {
	await chrome.width( 1200 );
	await chrome.go( `${ site }/wp-login.php` );
	await chrome.run( `document.querySelector( '#user_login' ).value = 'admin'; document.querySelector( '#user_pass' ).value = 'password'; document.querySelector( '#loginform' ).submit(); true` );
	// To open the next page before the answer is there would cancel the login. Between two pages there is nothing to ask.
	for ( let tries = 0; tries < 240 && ! ( await chrome.run( `! location.pathname.includes( 'wp-login' ) && document.readyState === 'complete'` ).catch( () => false ) ); tries++ ) {
		await sleep( 500 );
	}
	await chrome.go( `${ site }/wp-admin/post-new.php` );
	for ( let tries = 0; ! ( await chrome.run( `Boolean( window.wp?.apiFetch && window.wp.blocks?.getBlockType( 'core/group' ) )` ) ); tries++ ) {
		if ( tries === 240 ) {
			throw new Error( `the block editor of ${ site } did not load in two minutes: run the command again` );
		}
		await sleep( 500 );
	}
}

/** Switches the plugins of the sample site on, for what runs meanwhile, and off again. */
async function withPlugins( chrome, run ) {
	const plugins = ( await chrome.run( `wp.apiFetch( { path: '/wp/v2/plugins' } ).then( ( all ) => all.map( ( { plugin } ) => plugin ) )` ) ).filter( ( plugin ) => ! /^(akismet|hello)/.test( plugin ) );
	const turn = async ( status ) => {
		for ( const plugin of plugins ) {
			await chrome.run( `wp.apiFetch( { path: '/wp/v2/plugins/${ plugin }', method: 'POST', data: { status: '${ status }' } } ).then( () => true )` );
		}
	};
	if ( ! plugins.length ) {
		return;
	}
	try {
		await turn( 'active' );
		await run( plugins.map( ( plugin ) => plugin.split( '/' )[ 0 ] ) );
	} finally {
		await turn( 'inactive' );
	}
}

async function block() {
	const chrome = await openChrome(), admin = await openChrome();
	let problem;
	const print = async () => {
		await openEditor( chrome, `http://127.0.0.1:${ flags.port }` );
		console.log( await chrome.run( `( () => {
			const make = ( { blockName, attrs, innerBlocks } ) => {
				if ( ! wp.blocks.getBlockType( blockName ) ) throw new Error( 'the site has no block ' + blockName );
				return wp.blocks.createBlock( blockName, attrs ?? {}, innerBlocks.map( make ) );
			};
			return wp.blocks.serialize( wp.blockSerializationDefaultParser.parse( ${ JSON.stringify( inputs.join( '\n' ) ) } ).filter( ( { blockName } ) => blockName ).map( make ) );
		} )()` ) );
	};
	try {
		await openEditor( admin, `http://127.0.0.1:${ flags.port }` );
		// Core's blocks need no plugin.
		if ( inputs.join().match( /<!-- wp:[a-z0-9-]+\//) ) {
			await withPlugins( admin, print );
		} else {
			await print();
		}
	} catch ( error ) {
		problem = error.message.split( '\n' )[ 0 ];
	} finally {
		await Promise.all( [ chrome.close(), admin.close() ] );
	}
	if ( problem ) {
		fail( problem );
	}
}

async function check() {
	const facts = readFacts();
	const out = resolve( flags.out );
	const site = `http://127.0.0.1:${ flags.port }`;
	let shots = join( out, 'compare' );
	mkdirSync( shots, { recursive: true } );
	for ( let tries = 0; ; tries++ ) {
		const up = await fetch( site, { signal: AbortSignal.timeout( 20000 ) } ).then( ( response ) => response.ok, () => false );
		if ( up ) {
			break;
		}
		if ( tries === 60 ) {
			fail( `${ site } does not answer: is serve running?` );
		}
		await sleep( 2000 );
	}
	takePictures( facts.theme, out );
	const views = flags.only?.split( ',' ) ?? Object.keys( VIEWS );
	const shot = ( name ) => join( shots, `${ name }.png` );
	const captures = join( out, 'original/captures' );

	/** One view at one width: the two sides, and what is to be said besides their differences. */
	async function look( chrome, view, width ) {
		const lines = [], say = ( line ) => lines.push( line );
		if ( view === 'notfound' ) {
			await chrome.width( width );
			await chrome.go( site + VIEWS[ view ] );
			const { column } = await chrome.run( MEASURE );
			await chrome.shoot( shot( `${ view }-${ width }` ), width );
			return { view, width, column };
		}
		const from = await capture( chrome, out, view, width );
		await chrome.width( width );
		await chrome.go( site + VIEWS[ view ] );
		await chrome.pictures();
		const to = await chrome.run( MEASURE );
		if ( width === 320 ) {
			return { view, width, from, to };
		}
		const theme = shot( `theme-${ view }-${ width }` ), pair = join( shots, `pair-${ view }-${ width }.html` );
		await chrome.shoot( theme, width );
		writeFileSync( pair, `<body style="margin:0;display:flex;gap:8px;align-items:start;background:#d33">${ [ join( captures, `${ view }-${ width }.png` ), theme ].map( ( file ) => `<img src="${ pathToFileURL( file ).href }" width="${ width === 1200 ? 700 : 390 }">` ).join( '' ) }` );
		const pairWidth = ( width === 1200 ? 1400 : 780 ) + 8;
		await chrome.width( pairWidth );
		await chrome.go( pathToFileURL( pair ).href );
		await chrome.shoot( shot( `${ view }-${ width }` ), pairWidth );
		rmSync( theme );
		rmSync( pair );
		if ( view === 'index' ) {
			await chrome.width( width );
			await chrome.go( site );
			if ( await chrome.run( `( () => { const button = document.querySelector( '.wp-block-navigation__responsive-container-open' ); if ( ! button?.getClientRects().length ) return false; button.click(); return true; } )()` ) ) {
				await sleep( 600 );
				await chrome.shoot( join( shots, `menu-${ width }.png` ), width, 800 );
				say( `   the open menu: ${ join( shots, `menu-${ width }.png` ) }` );
			}
			await chrome.go( site );
			const count = `document.querySelectorAll( '.wp-block-post' ).length`;
			const before = await chrome.run( count );
			// The button that Query Loop Load More puts in place of the pagination.
			if ( await chrome.run( `Boolean( document.querySelector( '.wp-load-more__button' ) )` ) ) {
				await chrome.shoot( join( shots, `more-${ width }.png` ), width );
				// With infinite scroll the button does its work when it comes into view. Pressed as well, it would open the next page.
				await chrome.run( `document.querySelector( '.wp-load-more__button' ).scrollIntoView()` );
				await sleep( 2500 );
				if ( await chrome.run( count ) === before ) {
					await chrome.run( `document.querySelector( '.wp-load-more__button' )?.click()` );
					await sleep( 2500 );
				}
				const after = await chrome.run( count );
				await chrome.shoot( join( shots, `loaded-${ width }.png` ), width );
				say( `   load more: ${ before } -> ${ after } posts. Before: ${ join( shots, `more-${ width }.png` ) }, after: ${ join( shots, `loaded-${ width }.png` ) }` );
			}
		}
		return { view, width, from, to, lines };
	}

	/** What the block editor makes of every template, part and pattern. */
	async function blocks( chrome ) {
		const lines = [], say = ( line ) => lines.push( line );
		let invalid = 0;
		await openEditor( chrome, site );
		say( '\n== Blocks, in the block editor' );
		const files = [ 'templates', 'parts' ].flatMap( ( folder ) => readdirSync( join( facts.theme, folder ) ).filter( ( file ) => file.endsWith( '.html' ) ).map( ( file ) => [ `${ folder }/${ file }`, readFileSync( join( facts.theme, folder, file ), 'utf8' ) ] ) );
		// A pattern is PHP: the site says what comes out of it.
		const patterns = await chrome.run( `wp.apiFetch( { path: '/wp/v2/block-patterns/patterns' } ).then( ( all ) => all.filter( ( { name } ) => name.startsWith( '${ facts.slug }/' ) ).map( ( { name, content } ) => [ 'pattern ' + name, content ] ) )` );
		for ( const [ file, markup ] of [ ...files, ...patterns ] ) {
			const problems = await chrome.run( `( () => {
				const problems = [];
				// Markup a block's attributes do not declare can pass as valid and still be rewritten by the next save.
				const shape = ( html, whole ) => {
					const root = new DOMParser().parseFromString( html, 'text/html' ).body;
					const first = root.firstElementChild;
					return ( whole ? [ ...root.querySelectorAll( '*' ) ] : [ first ].filter( Boolean ) ).map( ( element ) => element.tagName + [ ...element.attributes ].map( ( { name, value } ) => name + '=' + ( name === 'class' ? value.trim().split( /\\s+/ ).sort().join( ' ' ) : name === 'style' ? value.split( ';' ).map( ( part ) => part.replace( /\\s+/g, '' ) ).filter( Boolean ).sort().join( ';' ) : value ) ).sort().join( ' ' ) ).join( ' > ' );
				};
				const walk = ( blocks ) => blocks.forEach( ( block ) => {
					const before = ( block.originalContent ?? '' ).trim(), saved = wp.blocks.getSaveContent( block.name, block.attributes, block.innerBlocks );
					if ( block.isValid && before && saved && shape( before, ! block.innerBlocks.length ) !== shape( saved, ! block.innerBlocks.length ) ) problems.push( block.name + ' is rewritten when the editor saves it: ' + before.slice( 0, 160 ) + ' -> ' + saved.slice( 0, 160 ) );
					if ( ! block.isValid ) problems.push( block.name + ' is invalid: ' + ( block.validationIssues ?? [] ).map( ( issue ) => issue.args.slice( 1 ).map( String ).reduce( ( message, value ) => message.replace( /%[so]/, () => value.replace( /\\s+/g, ' ' ).slice( 0, 220 ) ), String( issue.args[ 0 ] ) ) ).join( ' | ' ) );
					if ( [ 'core/html', 'core/freeform', 'core/missing', 'core/shortcode' ].includes( block.name ) ) problems.push( block.name + ' is not allowed: ' + String( block.originalContent ?? '' ).slice( 0, 120 ) );
					walk( block.innerBlocks );
				} );
				walk( wp.blocks.parse( ${ JSON.stringify( markup ) } ) );
				return problems;
			} )()` );
			invalid += problems.length;
			say( problems.length ? problems.map( ( problem ) => `   FAIL ${ file }: ${ problem }` ).join( '\n' ) : `   ok   ${ file }` );
		}
		// This browser goes on to take pictures, and a visitor has no admin bar.
		await chrome.send( 'Network.clearBrowserCookies' );
		return { lines, invalid };
	}

	const jobs = [ blocks, ...[ 1200, 390, 320 ].flatMap( ( width ) => views.filter( ( view ) => width > 320 || view !== 'notfound' ).map( ( view ) => ( chrome ) => look( chrome, view, width ) ) ) ];
	const [ editor, ...looks ] = await together( jobs );
	const reported = new Set();
	const first = [];
	// A desktop page either runs out of a phone's window or squeezes its posts into what the rest leaves.
	// Posts that stand side by side are narrow too, but reach across the window, and so does a single post.
	const spans = looks.filter( ( { width, from } ) => width === 390 && from ).map( ( { from } ) => Object.keys( from.found ).filter( isContent ).map( ( text ) => from.found[ text ].block ) ).filter( ( blocks ) => blocks.length );
	const squeezed = spans.length > 0 && spans.every( ( blocks ) => Math.max( ...blocks.map( ( [ , right ] ) => right ) ) - Math.min( ...blocks.map( ( [ left ] ) => left ) ) < 195 );
	let invalid = editor.invalid;
	for ( const { view, width, from, to, lines, column } of views.flatMap( ( name ) => looks.filter( ( item ) => item.view === name && item.width > 320 ) ) ) {
		if ( ! from ) {
			console.log( `\n== ${ view } at ${ width }, the theme alone: ${ shot( `${ view }-${ width }` ) }` );
			// Nothing of the original to hold it against, so it stands where the theme's own pages do.
			const page = looks.find( ( item ) => item.view === 'page' && item.width === width )?.to.column;
			if ( ! page ) {
				console.log( '   not compared: 404.html is held against page.html, so name both in --only' );
			}
			const amount = page && column ? Math.max( column.x + column.width - page.x - page.width, page.x - column.x ) : 0;
			if ( amount >= 15 ) {
				first.push( { view, width, amount, what: `${ column.width }px wide from x ${ column.x }, where the text of page.html is ${ page.width }px from x ${ page.x }`, kind: 'column', names: [ 'the search field of 404.html' ] } );
			}
			continue;
		}
		const { lines: changes, seen } = differences( from, to, width );
		console.log( `\n== ${ view } at ${ width }: ${ shot( `${ view }-${ width }` ) }` );
		from.hidden.forEach( ( line ) => console.log( line ) );
		console.log( `   height ${ from.height } -> ${ to.height }${ to.overflow > 0 ? `; OVERFLOWS sideways by ${ to.overflow }px (original ${ from.overflow }px)` : '' }` );
		const fresh = changes.filter( ( line ) => ! reported.has( width + line ) );
		const desktopOnly = width === 390 && ( squeezed || from.overflow > 100 );
		if ( desktopOnly ) {
			console.log( '   the original has no phone layout: its half of this picture is a desktop page, cropped or squeezed. Judge the theme\'s half alone.' );
		}
		// The other views have the same parts, and titles that WordPress words itself.
		if ( [ 'index', 'single', 'photo', 'page' ].includes( view ) && ! desktopOnly ) {
			for ( const { name, amount, what } of seen.filter( ( item ) => ! first.some( ( other ) => other.width === width && other.names.includes( item.name ) && other.kind === item.what.replace( /[\d.]+/g, '' ) ) ) ) {
				const same = first.find( ( other ) => other.width === width && other.what === what && ( other.view === view || what.includes( 'where the original' ) ) );
				if ( same ) {
					same.names.push( name );
				} else {
					first.push( { view, width, amount, what, kind: what.replace( /[\d.]+/g, '' ), names: [ name ] } );
				}
			}
		}
		const lost = width === 1200 && [ 'index', 'single' ].includes( view ) ? fresh.filter( ( line ) => line.endsWith( '": not on the page' ) && isContent( line.slice( 1, line.lastIndexOf( '"' ) ) ) ) : [];
		invalid += lost.length;
		lost.forEach( ( line ) => console.log( `   FAIL ${ line.replace( /not on the page$/, 'a post says this in the original, and the theme hides it' ) }` ) );
		fresh.filter( ( line ) => ! lost.includes( line ) ).slice( 0, 40 ).forEach( ( line ) => console.log( `   ${ line }` ) );
		if ( fresh.length < changes.length ) {
			console.log( `   and ${ changes.length - fresh.length } already listed for an earlier view` );
		}
		changes.forEach( ( line ) => reported.add( width + line ) );
		if ( width === 1200 && [ 'index', 'single' ].includes( view ) ) {
			missing( from, to, facts, out ).filter( ( line ) => ! reported.has( line ) ).forEach( ( line ) => reported.add( line ) && console.log( line ) );
		}
		lines.forEach( ( line ) => console.log( line ) );
	}
	// The smallest phones: sideways scrolling only, and only where the original has less of it.
	for ( const { view, from, to } of looks.filter( ( { width } ) => width === 320 ) ) {
		if ( to.overflow > Math.max( 0, from.overflow ) ) {
			invalid++;
			console.log( `\n   FAIL ${ view } at 320 scrolls sideways by ${ to.overflow }px (original ${ Math.max( 0, from.overflow ) }px)` );
		}
	}
	editor.lines.forEach( ( line ) => console.log( line ) );

	// Once more with the plugins that serve installed, which are off until here.
	if ( ! flags.only ) {
		const admin = await openChrome();
		const compare = shots;
		try {
			await openEditor( admin, site );
			await withPlugins( admin, async ( names ) => {
				shots = join( compare, 'with-plugins' );
				mkdirSync( shots, { recursive: true } );
				const [ again, ...seen ] = await together( [ blocks, ...[ [ 'index', 1200 ], [ 'index', 390 ], [ 'single', 1200 ], [ 'single', 390 ] ].map( ( [ view, width ] ) => ( chrome ) => look( chrome, view, width ) ) ] );
				console.log( `\n== With ${ names.join( ', ' ) } switched on: pictures of index and single in ${ shots }` );
				for ( const { view, width, from, to, lines } of seen ) {
					lines.forEach( ( line ) => console.log( line ) );
					if ( to.overflow > Math.max( 0, from.overflow ) ) {
						invalid++;
						console.log( `   FAIL ${ view } at ${ width } scrolls sideways by ${ to.overflow }px` );
					}
				}
				const failed = again.lines.filter( ( line ) => line.includes( 'FAIL' ) );
				invalid += again.invalid;
				console.log( failed.length ? failed.join( '\n' ) : '   ok   every template, part and pattern' );
			} );
		} finally {
			shots = compare;
			await admin.close();
		}
	}
	console.log( '\n== Rules, in the files' );
	const broken = lint( facts.theme );
	invalid += broken.length;
	console.log( broken.length ? broken.map( ( problem ) => `   FAIL ${ problem }` ).join( '\n' ) : '   ok' );
	if ( first.length ) {
		console.log( '\n== What a person would notice, the largest first' );
		first.sort( ( one, two ) => two.amount - one.amount ).slice( 0, 25 ).forEach( ( { view, width, what, names } ) => console.log( `   ${ view } at ${ width }: ${ names.slice( 0, 4 ).join( ', ' ) }${ names.length > 4 ? ` and ${ names.length - 4 } more` : '' }: ${ what }` ) );
	}
	console.log( `\nTUMBLR_CHECKED problems=${ invalid } large-differences=${ first.length } compare=${ shots } site=${ site }` );
	process.exit( invalid ? 1 : 0 );
}

/** Does what a visitor does, step by step, and takes a picture of the screen at the end. */
async function attempt() {
	readFacts();
	if ( ! inputs.length ) {
		fail( 'usage: tumblr.mjs try --out <dir> [--view single] [--width 390] [--with-plugins] click:<selector> hover:<selector> type:<text> key:Escape drag:<selector>:80,40 scroll:<selector or pixels> wait:500 read:<selector> count:<selector> shot:<name>' );
	}
	const width = process.argv.some( ( item ) => item.startsWith( '--width' ) ) ? parseInt( flags.width ) : 1200;
	const shots = join( resolve( flags.out ), 'compare' );
	mkdirSync( shots, { recursive: true } );
	const chrome = await openChrome();
	const keys = { Escape: 27, Enter: 13, Tab: 9, ' ': 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
	let problem;
	const screen = async ( name ) => {
		const { data } = await chrome.send( 'Page.captureScreenshot' );
		writeFileSync( join( shots, `${ name }.png` ), Buffer.from( data, 'base64' ) );
		console.log( `   the screen: ${ join( shots, `${ name }.png` ) }` );
	};
	const centre = async ( selector ) => await chrome.run( `( () => { const element = [ ...document.querySelectorAll( ${ JSON.stringify( selector ) } ) ].find( ( item ) => item.getClientRects().length ); if ( ! element ) return null; element.scrollIntoView( { block: 'nearest' } ); const box = element.getBoundingClientRect(); const at = [ box.left + box.width / 2, box.top + Math.min( box.height / 2, 400 ) ]; const top = document.elementFromPoint( ...at ); return { at, covered: top && ! element.contains( top ) && ! top.contains( element ) && top.outerHTML.slice( 0, 80 ) }; } )()` ) ?? Promise.reject( new Error( `nothing visible matches ${ selector }` ) );
	const mouse = ( type, [ x, y ], buttons = 1 ) => chrome.send( 'Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 } );
	const steps = async () => {
		await chrome.width( width );
		await chrome.go( `http://127.0.0.1:${ flags.port }${ VIEWS[ flags.view ] }` );
		for ( const step of inputs ) {
			const [ , what, rest ] = step.match( /^(\w+):([\s\S]*)$/ ) ?? fail( `${ step } is no step: write click:<selector>` );
			let said = '';
			if ( what === 'hover' ) {
				await mouse( 'mouseMoved', ( await centre( rest ) ).at, 0 );
			} else if ( what === 'click' ) {
				const { at, covered } = await centre( rest );
				await mouse( 'mousePressed', at );
				await mouse( 'mouseReleased', at, 0 );
				said = covered ? `COVERED by ${ covered }` : '';
			} else if ( what === 'drag' ) {
				const [ , selector, left, top, x, y ] = rest.match( /^(.*?)(?:@(\d+),(\d+))?:(-?\d+),(-?\d+)$/ ) ?? fail( 'write drag:<selector>:<x>,<y>, or drag:<selector>@<left>,<top>:<x>,<y> to take hold of it there' );
				let { at } = await centre( selector );
				if ( left ) {
					at = await chrome.run( `( ( { left, top } ) => [ left + ${ left }, top + ${ top } ] )( document.querySelector( ${ JSON.stringify( selector ) } ).getBoundingClientRect() )` );
				}
				const place = `JSON.stringify( ( ( { left, top } ) => [ left, top ].map( Math.round ) )( document.querySelector( ${ JSON.stringify( selector ) } ).getBoundingClientRect() ) )`;
				const before = await chrome.run( place );
				await mouse( 'mousePressed', at );
				for ( const part of [ 0.5, 1 ] ) {
					await mouse( 'mouseMoved', [ at[ 0 ] + x * part, at[ 1 ] + y * part ] );
				}
				await mouse( 'mouseReleased', [ at[ 0 ] + Number( x ), at[ 1 ] + Number( y ) ], 0 );
				said = `${ before } -> ${ await chrome.run( place ) }`;
			} else if ( what === 'type' ) {
				await chrome.send( 'Input.insertText', { text: rest } );
			} else if ( what === 'key' ) {
				const code = { key: rest, windowsVirtualKeyCode: keys[ rest ] ?? rest.toUpperCase().charCodeAt( 0 ), ...( ( rest.length === 1 || rest === 'Enter' ) && { text: rest === 'Enter' ? '\r' : rest } ) };
				await chrome.send( 'Input.dispatchKeyEvent', { type: 'keyDown', ...code } );
				await chrome.send( 'Input.dispatchKeyEvent', { type: 'keyUp', ...code, text: undefined } );
			} else if ( what === 'scroll' ) {
				await ( /^-?\d+$/.test( rest ) ? chrome.run( `scrollBy( 0, ${ rest } )` ) : centre( rest ) );
			} else if ( what === 'wait' ) {
				await sleep( Number( rest ) );
			} else if ( what === 'read' ) {
				said = await chrome.run( `[ ...document.querySelectorAll( ${ JSON.stringify( rest ) } ) ].slice( 0, 5 ).map( ( item ) => ( item.checkVisibility( { opacityProperty: true, visibilityProperty: true } ) ? 'visible: ' : 'hidden: ' ) + item.textContent.trim().replace( /\\s+/g, ' ' ).slice( 0, 100 ) ).join( ' | ' ) || 'nothing matches'` );
			} else if ( what === 'count' ) {
				said = await chrome.run( `document.querySelectorAll( ${ JSON.stringify( rest ) } ).length` );
			} else if ( what === 'shot' ) {
				await screen( rest );
			} else {
				fail( `there is no step ${ what }` );
			}
			await sleep( 350 );
			console.log( `   ${ step }${ said === '' ? '' : `  ${ said }` }` );
		}
		await screen( `try-${ flags.view }-${ width }` );
		console.log( `   ${ chrome.errors.size ? `SCRIPT ERRORS: ${ [ ...chrome.errors ].join( '; ' ) }` : 'no script errors' }; ended at ${ await chrome.run( 'location.href' ) }` );
	};
	const admin = flags[ 'with-plugins' ] && await openChrome();
	try {
		if ( admin ) {
			await openEditor( admin, `http://127.0.0.1:${ flags.port }` );
			await withPlugins( admin, steps );
		} else {
			await steps();
		}
	} catch ( error ) {
		problem = error.message.split( '\n' )[ 0 ];
	} finally {
		await Promise.all( [ chrome, admin ].filter( Boolean ).map( ( browser ) => browser.close() ) );
	}
	if ( problem ) {
		fail( problem );
	}
}

/** Cuts one picture out of a sprite, into the theme. */
async function crop() {
	const { theme } = readFacts();
	const box = flags.box?.split( ',' ).map( Number ) ?? [];
	if ( ! input || ! flags.to || box.length !== 4 || box.some( Number.isNaN ) ) {
		fail( 'usage: tumblr.mjs crop <picture> --out <dir> --box <left>,<top>,<width>,<height> --to <name>.png' );
	}
	const type = { jpg: 'jpeg', svg: 'svg+xml' }[ input.split( '.' ).pop().toLowerCase() ] ?? input.split( '.' ).pop().toLowerCase();
	const chrome = await openChrome();
	try {
		const cut = await chrome.run( `( async () => { const image = new Image(); image.src = 'data:image/${ type };base64,${ readFileSync( input ).toString( 'base64' ) }'; await image.decode(); const canvas = document.createElement( 'canvas' ); [ canvas.width, canvas.height ] = ${ JSON.stringify( box.slice( 2 ) ) }; canvas.getContext( '2d' ).drawImage( image, ${ box.join() }, 0, 0, ${ box.slice( 2 ).join() } ); return canvas.toDataURL( 'image/png' ).split( ',' )[ 1 ] + ' ' + image.naturalWidth + 'x' + image.naturalHeight; } )()` );
		const [ data, size ] = cut.split( ' ' );
		const file = join( theme, 'assets/images', basename( flags.to ) );
		mkdirSync( dirname( file ), { recursive: true } );
		writeFileSync( file, Buffer.from( data, 'base64' ) );
		writeFileSync( join( resolve( flags.out ), 'cropped.txt' ), `${ basename( input ) }\n`, { flag: 'a' } );
		console.log( `TUMBLR_CROPPED ${ file }, ${ box[ 2 ] }x${ box[ 3 ] } of ${ size }` );
	} finally {
		await chrome.close();
	}
}

if ( flags.help ) {
	console.log( readFileSync( fileURLToPath( import.meta.url ), 'utf8' ).match( /\/\*\*([\s\S]*?)\*\// )[ 1 ].replace( /^ \* ?/gm, '' ).trim() );
	process.exit();
}
await ( { prepare, sidebar, add, serve, block, measure, check, try: attempt, crop }[ command ] ?? ( () => fail( 'usage: tumblr.mjs prepare|sidebar|add|serve|block|measure|check|try|crop, or --help' ) ) )();
