#!/usr/bin/env node
/**
 * Tumblr theme HTML in, a starting point for a block theme out.
 *
 *   tumblr.mjs prepare <theme.html> --name "<Theme name>" --out <dir> [--background #fff] [--title-color #222] [--accent #0c7db7] [--css '<rules>']
 *   tumblr.mjs sidebar --out <dir> left|right [--width 300px] [--gap 40px] [--band] [--edge] [--static] [--only single]
 *   tumblr.mjs add     --out <dir> masonry|keys
 *   tumblr.mjs add     --out <dir> <new-name> --block core/group [--label "Snow"]
 *   tumblr.mjs serve   --out <dir> [--port 9480] [--plugins jetpack,blocks/modal]
 *   tumblr.mjs block   [--port 9480] '<!-- wp:name {…} /-->'
 *   tumblr.mjs measure --out <dir> [--view index] [--theme [--port 9480]] <selector>…
 *   tumblr.mjs check   --out <dir> [--port 9480] [--only index,single,…]
 *
 * prepare renders the Tumblr theme with the sample posts into <out>/original/, writes what the
 * theme holds to <out>/facts.json, and copies the starter theme to <out>/<slug>/ with the fonts.
 * The render runs the theme's own scripts; --static leaves them out. --css adds rules to the render alone.
 * sidebar rewrites the starter's templates to a sidebar beside the posts: the header part goes in it, or
 * with --band stays on top, across the page, and a new sidebar part goes in it. With --edge the sidebar stands
 * at the edge of the window, not beside a centred column. With --static it scrolls away with the page. --only
 * names the templates that get it.
 * add copies a behaviour into the theme, as a script and a block style of its block. A new name with --block gets an
 * empty script, wired in the same way.
 * serve runs the theme in WordPress Playground with the same sample posts. --plugins adds plugins: a slug is one of
 * WordPress.org, blocks/<slug> one of the Special Projects blocks, owner/repo the latest release of a GitHub plugin.
 * block prints a block as the editor of the running site saves it, for a block whose HTML is hard to write by hand.
 * measure prints the boxes and type of the original's elements or, with --theme, of the block theme's.
 * check compares the two in Chrome and validates every template, part and pattern in the block editor.
 *
 * How a tag or a block resolves follows Automattic/tumblr-theme-garden.
 */
import { spawn, spawnSync } from 'node:child_process';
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
	options: { name: { type: 'string' }, out: { type: 'string' }, port: { type: 'string', default: '9480' }, only: { type: 'string' }, view: { type: 'string', default: 'index' },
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
		body: content, caption: content, description: content, excerpt: 'A sample excerpt.', posttype: post.type, posttypenoun: post.type.replace( /^./, ( first ) => first.toUpperCase() ), postid: String( 100 - index ),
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
		audio: '<audio controls style="width:100%" src="../sample/audio.mp3"></audio>', rawaudiourl: '../sample/audio.mp3', externalaudiourl: '', albumarturl: '', trackname: 'Sample track', artist: 'Jane Doe', album: 'Sample album',
		video: `<video controls style="width:100%" src="../sample/video.mp4" poster="${ media( 'photo-1.jpg' ) }"></video>`,
		author: 'John Doe', postauthorname: 'John Doe', postauthortitle: sample.title, postblogname: sample.title, postauthorurl: 'index.html',
		postnotes: `<ol class="notes">${ sample.comments.map( ( comment ) => `<li class="note"><a href="#" class="avatar_frame"><img src="${ media( 'avatar.png' ) }" class="avatar" alt=""></a><span class="action"><b>${ comment.author }</b> says: ${ comment.text }</span><div class="clear"></div></li>` ).join( '' ) }</ol>`,
	};
}

const BLOG = {
	title: sample.title, description: sample.description, metadescription: sample.description, name: 'sample', blogurl: 'https://example.com/', rss: '#', favicon: media( 'avatar.png' ),
	headerimage: '', backgroundcolor: flags.background, titlecolor: flags[ 'title-color' ], accentcolor: flags.accent, titlefont: 'Georgia', titlefontweight: 'bold', bodyfont: 'Helvetica Neue', avatarshape: 'circle',
	copyrightyears: String( new Date().getFullYear() ), currentpage: '1', totalpages: '2', nextpage: '#', previouspage: '#', previouspost: '#', nextpost: '#',
	searchresultcount: String( sample.posts.length ), tag: 'sample', urlsafetag: 'sample', tagurl: 'tag.html', tagurlchrono: 'tag.html', tagresultcount: String( sample.posts.length ),
	customcss: '', language: 'en', currentstate: '', externalstate: '', pinnedpostlabel: 'Pinned', asklabel: '', submitlabel: '', target: '',
};

/* ---------------------------------------------------------------- rendering */

function renderView( tree, view, options, seen ) {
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
			case 'audioplayer': case 'audioembed': return post?.type === 'audio';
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
				result = media( 'avatar.png' );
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

/* ---------------------------------------------------------------- prepare */

async function fetchText( url ) {
	const response = await fetch( url, { headers: { 'User-Agent': BROWSER_UA }, signal: AbortSignal.timeout( 20000 ) } );
	if ( ! response.ok ) {
		throw new Error( `${ response.status }` );
	}
	return response.text();
}

/** Downloads the Latin files of a Google Fonts stylesheet, and returns theme.json fontFace entries by family. */
async function localFonts( url, directory, families ) {
	const css = await fetchText( url );
	const subsets = [ ...css.matchAll( /(?:\/\*\s*([\w-]+)\s*\*\/\s*)?@font-face\s*\{([^}]*)\}/g ) ].filter( ( [ , subset ] ) => ! subset || subset === 'latin' );
	for ( const [ , , rule ] of subsets ) {
		const get = ( property ) => rule.match( new RegExp( `${ property }:\\s*([^;]+);` ) )?.[ 1 ].trim().replace( /^['"]|['"]$/g, '' );
		const family = get( 'font-family' );
		const face = { fontFamily: family, fontStyle: get( 'font-style' ) ?? 'normal', fontWeight: get( 'font-weight' ) ?? '400' };
		const file = `${ family }-${ face.fontWeight }-${ face.fontStyle }`.toLowerCase().replace( /[^a-z0-9]+/g, '-' ) + '.woff2';
		const response = await fetch( rule.match( /url\(["']?([^"')]+)/ )[ 1 ] );
		mkdirSync( directory, { recursive: true } );
		writeFileSync( join( directory, file ), Buffer.from( await response.arrayBuffer() ) );
		( families[ family ] ??= [] ).push( { ...face, src: [ `file:./assets/fonts/${ file }` ] } );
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
	const response = await fetch( url, { headers: { 'User-Agent': BROWSER_UA }, signal: AbortSignal.timeout( 20000 ) } );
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
	[ /lightbox|fancybox|colorbox|magnific|photoswipe/i, 'the image block\'s lightbox' ], [ /fitvids|photoset|pxu/i, 'core\'s embeds and gallery' ],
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
				await localFonts( href.replace( /^http:/, 'https:' ), join( written ? join( out, 'fonts' ) : theme, 'assets/fonts' ), fonts );
				continue;
			}
			const css = await fetchText( href );
			const file = `assets/${ stylesheets.length + 1 }-${ basename( new URL( href ).pathname ).replace( /[^\w.-]/g, '' ).replace( /(\.css)?$/, '.css' ) }`;
			writeFileSync( join( out, 'original', file ), css.replace( /url\(\s*(["']?)(?!data:|https?:|\/\/|#)([^"')]+)\1\s*\)/g, ( _, quote, path ) => `url(${ new URL( path, href ) })` ) );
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
			await localFonts( url, join( written ? join( out, 'fonts' ) : theme, 'assets/fonts' ), fonts ).catch( ( error ) => failed.push( `${ url } (${ error.message })` ) );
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
		// An inline script may name a service in passing: one that loads it is meant.
		if ( SERVICES.test( src || body ) && ( src || /createElement\(\s*(["']script|s\s*\))|_gaq|gtag\(|Hatena|___gcfg/.test( body ) ) ) {
			entry.kind = 'service, left out';
			continue;
		}
		const file = `scripts/${ scripts.length }-${ src ? basename( src.replace( /[?#].*/, '' ) ).replace( /[^\w.-]/g, '' ).replace( /(\.js)?$/, '.js' ) : 'inline.js' }`;
		try {
			const code = src ? await fetchText( src ) : body;
			mkdirSync( join( out, 'original/scripts' ), { recursive: true } );
			writeFileSync( join( out, 'original', file ), code );
			locals.set( src || body, tag.replace( /\s(src|integrity|crossorigin|async|defer)(\s*=\s*("[^"]*"|'[^']*'))?/gi, '' ).replace( /<script\b([^>]*)>[\s\S]*/i, ( _, rest ) => `<script${ rest } src="${ file }"></script>` ) );
			entry.file = `original/${ file }`;
			entry.replacedBy = src ? REPLACED_BY.find( ( [ name ] ) => name.test( basename( src ) ) )?.[ 1 ] : undefined;
		} catch ( error ) {
			entry.kind = `not found (${ error.message })`;
		}
	}
	for ( const [ view, html ] of Object.entries( pages ) ) {
		let page = html.replace( script, ( tag, attributes, body ) => {
			const src = unescape( attributes.match( /src\s*=\s*["']([^"']+)/i )?.[ 1 ] ?? '' ).replace( /^\/\//, 'https://' );
			return flags.static ? '' : locals.get( src || body ) ?? '';
		} ).replace( /<iframe\b[^>]*src=["'](?:["']|[^"']*tumblr\.com)[^>]*>(?:\s*<\/iframe>)?/gi, '' );
		replaced.forEach( ( to, from ) => ( page = page.replaceAll( from, to ) ) );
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
	const fontSources = await otherFonts( css, join( written ? join( out, 'fonts' ) : theme, 'assets/fonts' ), fonts, failed );
	const images = {};
	for ( const url of new Set( css.replace( /@font-face\s*\{[^}]*\}/g, '' ).replace( script, '' ).match( /(?:https?:)?\/\/[^\s"'()<>?,]+\.(?:png|jpe?g|gif|svg|webp)\b/gi ) ?? [] ) ) {
		if ( SERVICES.test( url ) ) {
			continue;
		}
		const name = basename( new URL( url, 'https://example.com' ).pathname ).replace( /[^\w.-]/g, '' );
		const file = `images/${ Object.values( images ).includes( `images/${ name }` ) ? `${ Object.keys( images ).length }-` : '' }${ name }`;
		await download( url.replace( /^\/\//, 'https://' ), join( out, file ) ).then( () => ( images[ url ] = file ), ( error ) => failed.push( `${ url } (${ error.message })` ) );
	}
	// A server that refuses sends one notice for every picture.
	for ( const same of Map.groupBy( Object.entries( images ), ( [ , file ] ) => readFileSync( join( out, file ) ).toString( 'base64' ) ).values() ) {
		if ( same.length > 1 ) {
			same.forEach( ( [ url, file ] ) => {
				delete images[ url ];
				failed.push( `${ url } (the same picture as at another address, so maybe a notice: look at ${ file })` );
			} );
		}
	}
	const facts = {
		name: flags.name, slug, theme,
		licence: [ ...new Set( raw.split( '\n' ).map( ( line ) => line.replace( /<!--|-->|<[^>]*>|\{[^}]*\}|&\w+;/g, ' ' ).replace( /\s+/g, ' ' ).trim() ).filter( ( line ) => /licen[sc]e|copyright|creative commons|all rights|terms:|author:|theme by|credit|permission|redistribut|free to use|do not (remove|delete|copy|modify|edit)/i.test( line ) && line.length > 12 && line.length < 300 ) ) ].slice( 0, 10 ),
		options: [ ...options.values() ].map( ( { name, value, choices } ) => ( { name, default: value, ...( choices.length > 1 && { choices } ) } ) ),
		blogAppearance: Object.fromEntries( [ [ 'BackgroundColor', BLOG.backgroundcolor ], [ 'TitleColor', BLOG.titlecolor ], [ 'AccentColor', BLOG.accentcolor ], [ 'TitleFont', BLOG.titlefont ], [ 'BodyFont', BLOG.bodyfont ] ].filter( ( [ tag ] ) => new RegExp( `\\{(RGB)?${ tag }\\}`, 'i' ).test( raw ) ) ),
		...( flags.css && { addedCss: flags.css } ),
		postTypes: [ ...seen.formats ], dropped: [ ...seen.dropped ].sort(), unknown: [ ...seen.unknown ].sort(), repairs: [ ...notes ],
		fontFace: fonts,
		fontSources, images, stylesheets, failed, scripts,
	};
	writeFileSync( join( out, 'facts.json' ), JSON.stringify( facts, null, 2 ) );
	console.log( JSON.stringify( facts, null, 2 ) );
	console.log( `TUMBLR_PREPARED theme=${ theme }${ written ? ' (kept as it was)' : '' } original=${ join( out, 'original' ) } facts=${ join( out, 'facts.json' ) }` );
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
		fail( 'usage: tumblr.mjs sidebar --out <dir> left|right [--width 300px] [--gap 40px] [--band] [--edge] [--static] [--only single]' );
	}
	const indent = ( markup ) => markup.trim().replace( /^(?=.)/gm, '\t' );
	const header = '<!-- wp:template-part {"slug":"header","tagName":"header","area":"header"} /-->';
	const footer = '<!-- wp:template-part {"slug":"footer","tagName":"footer","area":"footer"} /-->';
	const part = flags.band ? '<!-- wp:template-part {"slug":"sidebar","tagName":"aside"} /-->' : header;
	// A part's wrapper is as tall as what it holds, so the group that sticks stands around the part, in the column.
	const side = `<!-- wp:column {"width":"${ flags.width }"} -->
<div class="wp-block-column" style="flex-basis:${ flags.width }">
	<!-- wp:group {"metadata":{"name":"Sidebar"},${ flags.static ? '' : '"style":{"position":{"type":"sticky","top":"0px"}},' }"layout":{"type":"default"}} -->
	<div class="wp-block-group">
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
		const page = `<!-- wp:group {"metadata":{"name":"Page"},"style":{"spacing":{"margin":{"top":"0"}}},"layout":${ layout }} -->
<div class="wp-block-group" style="margin-top:0">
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
	console.log( `TUMBLR_SIDEBAR ${ input }, ${ flags.width }: ${ files.length } templates rewritten; the sidebar is parts/${ flags.band ? 'sidebar' : 'header' }.html` );
}

const BEHAVIOURS = {
	masonry: { block: 'core/post-template', styles: { masonry: 'Masonry' } },
	keys: { block: 'core/query', styles: { keys: 'Keyboard shortcuts' } },
};

function add() {
	const { theme, slug } = readFacts();
	const prefix = slug.replace( /-/g, '_' ).replace( /^(\d)/, 'theme_$1' );
	const path = join( theme, 'functions.php' );
	let php = readFileSync( path, 'utf8' );
	for ( const name of inputs ) {
		const own = flags.block && ! BEHAVIOURS[ name ];
		const behaviour = own ? { block: flags.block, styles: { [ name ]: flags.label ?? name.replace( /-/g, ' ' ).replace( /^./, ( first ) => first.toUpperCase() ) } } : BEHAVIOURS[ name ] ?? fail( `there is no behaviour ${ name }: ${ Object.keys( BEHAVIOURS ).join( ', ' ) }. A new one needs --block` );
		if ( existsSync( join( theme, `assets/js/${ name }.js` ) ) ) {
			fail( `the theme has ${ name } already` );
		}
		const list = php.match( /\$stylesheets = array\(\n([\s\S]*?)\t\);/ )?.[ 1 ] ?? fail( `${ path } has no $stylesheets list any more: add ${ name } by hand from ${ join( ROOT, 'behaviours' ) }` );
		const file = `${ behaviour.block.replace( '/', '-' ) }.css`;
		const sheet = join( theme, 'assets/css/blocks', file );
		mkdirSync( join( theme, 'assets/js' ), { recursive: true } );
		writeFileSync( join( theme, `assets/js/${ name }.js` ), own ? `/**\n * Says what it does, and what the page does without it.\n */\nfor ( const block of document.querySelectorAll( '.is-style-${ name }' ) ) {\n}\n` : readFileSync( join( ROOT, `behaviours/${ name }.js` ), 'utf8' ) );
		const style = join( ROOT, `behaviours/${ name }.css` );
		const styled = ! own && existsSync( style );
		if ( styled ) {
			writeFileSync( sheet, [ existsSync( sheet ) && readFileSync( sheet, 'utf8' ).trim(), readFileSync( style, 'utf8' ).trim() ].filter( Boolean ).join( '\n\n' ) + '\n' );
		}
		if ( styled && ! list.includes( `'${ behaviour.block }'` ) ) {
			const rows = [ ...list.matchAll( /'([\w\/-]+)'\s*=>\s*'([\w.-]+)'/g ) ].map( ( [ , block, css ] ) => [ block, css ] ).concat( [ [ behaviour.block, file ] ] ).sort( ( [ one ], [ two ] ) => ( one < two ? -1 : 1 ) );
			const longest = Math.max( ...rows.map( ( [ block ] ) => block.length ) );
			php = php.replace( list, rows.map( ( [ block, css ] ) => `\t\t'${ block }'${ ' '.repeat( longest - block.length ) } => '${ css }',\n` ).join( '' ) );
		}
		if ( ! php.includes( `${ prefix }_behaviours` ) ) {
			php = `${ php.trimEnd() }

/**
 * Registers the block styles that come with a script.
 */
function ${ prefix }_behaviours() {
}
add_action( 'init', '${ prefix }_behaviours' );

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
		const styles = Object.entries( behaviour.styles );
		php = php.replace( `function ${ prefix }_behaviours() {\n`, ( start ) => start + styles.map( ( [ style, label ] ) => `\tregister_block_style(\n\t\t'${ behaviour.block }',\n\t\tarray(\n\t\t\t'name'  => '${ style }',\n\t\t\t'label' => __( '${ label }', '${ slug }' ),\n\t\t)\n\t);\n` ).join( '' ) )
			.replace( '\t$scripts = array(\n', ( start ) => start + styles.map( ( [ style ] ) => `\t\t'${ style }' => '${ name }',\n` ).join( '' ) );
		console.log( `TUMBLR_ADDED ${ name }: give ${ behaviour.block } the class ${ styles.map( ( [ style ] ) => `is-style-${ style }` ).join( ' or ' ) }` );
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
		const response = await fetch( `https://api.github.com/repos/${ BLOCKS }/releases?per_page=100&page=${ page }` );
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
	// The site gets a logo only where the theme shows the blog's avatar.
	const logo = [ 'index', 'single' ].some( ( view ) => /avatar\.png/.test( readFileSync( join( out, 'original', `${ view }.html` ), 'utf8' ).replace( /<head[\s\S]*?<\/head>|<ol class="notes">[\s\S]*?<\/ol>/gi, '' ) ) ) ? 1 : 0;
	const names = flags.plugins.split( ',' ).filter( Boolean );
	const plugins = ( await Promise.all( names.map( pluginSource ) ) ).map( ( pluginData ) => ( { step: 'installPlugin', pluginData, options: { activate: true } } ) );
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
	const site = spawn( line[ 0 ], line.slice( 1 ), { stdio: 'inherit' } ).on( 'exit', ( code ) => process.exit( code ?? 1 ) );
	// A stop meant for this script alone would leave the site running without it, and sfw passes no signal on.
	const family = ( pid ) => [ pid, ...spawnSync( 'pgrep', [ '-P', pid ], { encoding: 'utf8' } ).stdout.split( '\n' ).filter( Boolean ).flatMap( family ) ];
	for ( const signal of [ 'SIGINT', 'SIGTERM', 'SIGHUP' ] ) {
		process.on( signal, () => {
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

async function openChrome() {
	const binary = CHROMES.find( ( path ) => path && existsSync( path ) ) ?? fail( 'no Chrome found: set CHROME_PATH' );
	const profile = mkdtempSync( join( tmpdir(), 'tumblr-chrome-' ) );
	const chrome = spawn( binary, [ '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${ profile }`, '--hide-scrollbars', '--no-first-run', 'about:blank' ], { stdio: 'ignore' } );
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
			await Promise.race( [ loaded, sleep( 30000 ) ] );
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
		async shoot( file, width, tall = 7000 ) {
			// WordPress loads images below the first screen lazily: load them all.
			await this.run( `[ ...document.images ].forEach( ( image ) => { image.loading = 'eager'; image.decoding = 'sync'; } )` );
			for ( let tries = 0; tries < 40 && ! ( await this.run( `[ ...document.images ].every( ( image ) => image.complete )` ) ); tries++ ) {
				await sleep( 250 );
			}
			await this.run( `Promise.allSettled( [ ...document.images ].map( ( image ) => image.decode() ) ).then( () => new Promise( ( done ) => requestAnimationFrame( () => requestAnimationFrame( () => done( true ) ) ) ) )` );
			// A fixed background covers the first screen alone in a picture of the whole page. One that is sized to the screen stays.
			await this.run( `[ document.documentElement, document.body ].forEach( ( element ) => { if ( ! /cover|contain/.test( getComputedStyle( element ).backgroundSize ) ) element.style.backgroundAttachment = 'scroll'; } )` );
			const height = Math.min( tall, await this.run( 'document.documentElement.scrollHeight' ) );
			const { data } = await send( 'Page.captureScreenshot', { captureBeyondViewport: true, clip: { x: 0, y: 0, width, height, scale: 1 } } );
			writeFileSync( file, Buffer.from( data, 'base64' ) );
		},
		async close() {
			await Promise.race( [ new Promise( ( done ) => chrome.on( 'exit', done ) ), send( 'Browser.close' ).then( () => sleep( 3000 ) ) ] );
			chrome.kill();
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
				await reportHidden( chrome );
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
		if ( text.length < 3 || text in found || ! box || box.width < 2 || ! element.checkVisibility( { opacityProperty: true, visibilityProperty: true } ) ) continue;
		const style = getComputedStyle( element );
		found[ text ] = { x: Math.round( box.left ), y: Math.round( box.top + box.height / 2 + scrollY ), size: style.fontSize, weight: style.fontWeight, style: style.fontStyle, color: style.color, family: style.fontFamily.split( ',' )[ 0 ].replace( /['"]/g, '' ), transform: style.textTransform };
	}
	return { found, all: all.join( ' ' ).toLowerCase().replace( /[^\\p{L}\\p{N}]+/gu, '' ), overflow: document.documentElement.scrollWidth - innerWidth, height: document.documentElement.scrollHeight };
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

async function reportHidden( chrome ) {
	if ( chrome.errors.size ) {
		console.log( `   script errors in the original: ${ [ ...chrome.errors ].join( '; ' ) }` );
	}
	const causes = Object.entries( await chrome.run( HIDDEN ) );
	if ( causes.length ) {
		console.log( `   HIDDEN in the original, waiting for a script or a pointer: ${ causes.map( ( [ cause, count ] ) => `${ cause } x${ count }` ).join( ', ' ) }. If a script shows it on load, run prepare again with --css to do the same.` );
	}
}

function differences( original, theme ) {
	const lines = [];
	let drift = 0;
	// A column that moved as a whole is one difference, not one for every line in it.
	const moves = Object.keys( original.found ).filter( ( text ) => theme.found[ text ] ).map( ( text ) => theme.found[ text ].x - original.found[ text ].x );
	const usual = moves.find( ( move ) => moves.filter( ( other ) => other === move ).length > moves.length / 2 ) ?? 0;
	if ( Math.abs( usual ) > 3 ) {
		lines.push( `most of the text: ${ usual > 0 ? '+' : '' }${ usual }px sideways, left out below` );
	}
	for ( const [ text, from ] of Object.entries( original.found ) ) {
		const to = theme.found[ text ];
		// Text that one side splits into spans or blocks and the other does not is still there.
		if ( ! to && theme.all.includes( text.replace( /[^\p{L}\p{N}]+/gu, '' ) ) ) {
			continue;
		}
		if ( ! to ) {
			lines.push( `"${ text }": not on the page` );
			continue;
		}
		const changed = [];
		const offset = to.y - from.y;
		if ( Math.abs( offset - drift ) > 3 ) {
			changed.push( `${ offset - drift > 0 ? '+' : '' }${ offset - drift }px below what is above it` );
		}
		drift = offset;
		if ( Math.abs( to.x - from.x - usual ) > 3 ) {
			changed.push( `x ${ from.x + usual } -> ${ to.x }` );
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
	return lines;
}

/** The rules of block-rules.md that can be read from the files. */
function lint( theme ) {
	const problems = [];
	const read = ( file ) => readFileSync( join( theme, file ), 'utf8' );
	const files = readdirSync( theme, { recursive: true } );
	const functions = read( 'functions.php' );
	const code = files.filter( ( name ) => /\.(php|css|html|json|js)$/.test( name ) ).map( read ).join( '\n' );
	for ( const file of files.filter( ( name ) => /^assets\/(fonts|images|icons|js)\/.+\.\w+$/.test( name ) ) ) {
		if ( ! code.includes( basename( file ) ) && ! ( file.startsWith( 'assets/js/' ) && functions.includes( `'${ basename( file, '.js' ) }'` ) ) ) {
			problems.push( `${ file } is not used: delete it` );
		}
		if ( /\.js$/.test( file ) && /\bjQuery\b|\$\(|innerHTML|\beval\(|https?:\/\/(?!www\.w3\.org)/.test( read( file ) ) ) {
			problems.push( `${ file } has jQuery, innerHTML, eval or another site's address: write it in plain JavaScript on the DOM` );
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
	await sleep( 3000 );
	await chrome.go( `${ site }/wp-admin/post-new.php` );
	for ( let tries = 0; tries < 60 && ! ( await chrome.run( `Boolean( window.wp?.blocks?.getBlockType( 'core/group' ) )` ) ); tries++ ) {
		await sleep( 500 );
	}
}

async function block() {
	const chrome = await openChrome();
	let problem;
	try {
		await openEditor( chrome, `http://127.0.0.1:${ flags.port }` );
		console.log( await chrome.run( `( () => {
			const make = ( { blockName, attrs, innerBlocks } ) => {
				if ( ! wp.blocks.getBlockType( blockName ) ) throw new Error( 'the site has no block ' + blockName );
				return wp.blocks.createBlock( blockName, attrs ?? {}, innerBlocks.map( make ) );
			};
			return wp.blocks.serialize( wp.blockSerializationDefaultParser.parse( ${ JSON.stringify( inputs.join( '\n' ) ) } ).filter( ( { blockName } ) => blockName ).map( make ) );
		} )()` ) );
	} catch ( error ) {
		problem = error.message.split( '\n' )[ 0 ];
	} finally {
		await chrome.close();
	}
	if ( problem ) {
		fail( problem );
	}
}

async function check() {
	const facts = readFacts();
	const out = resolve( flags.out );
	const site = `http://127.0.0.1:${ flags.port }`;
	// One folder for each site: with plugins, and without.
	const shots = join( out, `compare-${ flags.port }` );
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
	const chrome = await openChrome();
	const reported = new Set();
	let invalid = 0, large = 0;
	try {
		for ( const view of flags.only?.split( ',' ) ?? Object.keys( VIEWS ) ) {
			for ( const width of [ 1200, 390 ] ) {
				await chrome.width( width );
				if ( view === 'notfound' ) {
					await chrome.go( site + VIEWS[ view ] );
					await chrome.shoot( join( shots, `${ view }-${ width }.png` ), width );
					console.log( `\n== ${ view } at ${ width }, the theme alone: ${ join( shots, `${ view }-${ width }.png` ) }` );
					continue;
				}
				const sides = [];
				for ( const [ side, url ] of [ [ 'original', pathToFileURL( join( out, 'original', `${ view }.html` ) ).href ], [ 'theme', site + VIEWS[ view ] ] ] ) {
					await chrome.go( url );
					sides.push( await chrome.run( MEASURE ) );
					if ( side === 'original' && width === 1200 && [ 'index', 'single' ].includes( view ) ) {
						await reportHidden( chrome );
					}
					await chrome.shoot( join( shots, `${ side }.png` ), width );
				}
				const pair = join( shots, 'pair.html' );
				writeFileSync( pair, `<body style="margin:0;display:flex;gap:8px;align-items:start;background:#d33">${ [ 'original', 'theme' ].map( ( side ) => `<img src="${ side }.png" width="${ width === 1200 ? 700 : 390 }">` ).join( '' ) }` );
				const pairWidth = ( width === 1200 ? 1400 : 780 ) + 8;
				await chrome.width( pairWidth );
				await chrome.go( pathToFileURL( pair ).href );
				await chrome.shoot( join( shots, `${ view }-${ width }.png` ), pairWidth );
				const lines = differences( ...sides );
				console.log( `\n== ${ view } at ${ width }: ${ join( shots, `${ view }-${ width }.png` ) }` );
				console.log( `   height ${ sides[ 0 ].height } -> ${ sides[ 1 ].height }${ sides[ 1 ].overflow > 0 ? `; OVERFLOWS sideways by ${ sides[ 1 ].overflow }px (original ${ sides[ 0 ].overflow }px)` : '' }` );
				const fresh = lines.filter( ( line ) => ! reported.has( width + line ) );
				const desktopOnly = width === 390 && sides[ 0 ].overflow > 100;
				if ( desktopOnly ) {
					console.log( '   the original has no phone layout: its half of this picture is a cropped desktop page. Judge the theme\'s half alone.' );
				}
				large += desktopOnly ? 0 : fresh.filter( ( line ) => /not on the page|[+-]\d{2,}px below/.test( line ) && ! /[+-][1-3]\dpx below/.test( line ) ).length;
				fresh.slice( 0, 40 ).forEach( ( line ) => console.log( `   ${ line }` ) );
				if ( fresh.length < lines.length ) {
					console.log( `   and ${ lines.length - fresh.length } already listed for an earlier view` );
				}
				lines.forEach( ( line ) => reported.add( width + line ) );
				if ( view === 'index' ) {
					await chrome.width( width );
					await chrome.go( site );
					if ( await chrome.run( `( () => { const button = document.querySelector( '.wp-block-navigation__responsive-container-open' ); if ( ! button?.getClientRects().length ) return false; button.click(); return true; } )()` ) ) {
						await sleep( 600 );
						await chrome.shoot( join( shots, `menu-${ width }.png` ), width, 800 );
						console.log( `   the open menu: ${ join( shots, `menu-${ width }.png` ) }` );
					}
					await chrome.go( site );
					const count = `document.querySelectorAll( '.wp-block-post' ).length`;
					const before = await chrome.run( count );
					// The button that Query Loop Load More puts in place of the pagination.
					if ( await chrome.run( `( () => { const button = document.querySelector( '.wp-load-more__button' ); button?.scrollIntoView(); return Boolean( button ); } )()` ) ) {
						await chrome.shoot( join( shots, `more-${ width }.png` ), width );
						await chrome.run( `document.querySelector( '.wp-load-more__button' )?.click()` );
						await sleep( 2500 );
						console.log( `   load more: ${ before } -> ${ await chrome.run( count ) } posts, button in ${ join( shots, `more-${ width }.png` ) }` );
					}
				}
			}
		}
		// The smallest phones: sideways scrolling only, and only where the original has less of it.
		await chrome.width( 320 );
		for ( const view of ( flags.only?.split( ',' ) ?? Object.keys( VIEWS ) ).filter( ( name ) => name !== 'notfound' ) ) {
			const over = [];
			for ( const url of [ pathToFileURL( join( out, 'original', `${ view }.html` ) ).href, site + VIEWS[ view ] ] ) {
				await chrome.go( url );
				over.push( await chrome.run( 'document.documentElement.scrollWidth - 320' ) );
			}
			if ( over[ 1 ] > Math.max( 0, over[ 0 ] ) ) {
				invalid++;
				console.log( `\n   FAIL ${ view } at 320 scrolls sideways by ${ over[ 1 ] }px (original ${ Math.max( 0, over[ 0 ] ) }px)` );
			}
		}
		[ 'original.png', 'theme.png', 'pair.html' ].forEach( ( file ) => rmSync( join( shots, file ), { force: true } ) );

		await openEditor( chrome, site );
		console.log( '\n== Blocks, in the block editor' );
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
			console.log( problems.length ? problems.map( ( problem ) => `   FAIL ${ file }: ${ problem }` ).join( '\n' ) : `   ok   ${ file }` );
		}
	} finally {
		await chrome.close();
	}
	console.log( '\n== Rules, in the files' );
	const broken = lint( facts.theme );
	invalid += broken.length;
	console.log( broken.length ? broken.map( ( problem ) => `   FAIL ${ problem }` ).join( '\n' ) : '   ok' );
	console.log( `\nTUMBLR_CHECKED problems=${ invalid } large-differences=${ large } compare=${ shots } site=${ site }` );
	process.exit( invalid ? 1 : 0 );
}

if ( flags.help ) {
	console.log( readFileSync( fileURLToPath( import.meta.url ), 'utf8' ).match( /\/\*\*([\s\S]*?)\*\// )[ 1 ].replace( /^ \* ?/gm, '' ).trim() );
	process.exit();
}
await ( { prepare, sidebar, add, serve, block, measure, check }[ command ] ?? ( () => fail( 'usage: tumblr.mjs prepare|sidebar|add|serve|block|measure|check, or --help' ) ) )();
