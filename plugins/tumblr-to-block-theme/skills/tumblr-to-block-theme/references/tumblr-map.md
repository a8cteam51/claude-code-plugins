# Tumblr theme language → blocks

Every tag and block that Automattic's Tumblr Theme Garden plugin knows, as WordPress 7.2 blocks. Look up the ones the theme uses.

- `…` stands for the rest of a name: `{PhotoURL…}` is `{PhotoURL-500}`, `{PhotoURL-HighRes}` and the others.
- A tag with `Plaintext`, `JS`, `JSPlaintext`, `URLEncoded` or `RGB` before its name is the same tag.
- `{block:X}` around `{X}` only asks if there is one. Blocks print nothing when there is none.
- "In a pattern" means a plugin's block: see `plugins.md`.

## Views

| Tumblr | Block theme |
|---|---|
| `{block:IndexPage}`, `{block:HomePage}`, `{block:Posts}` | `parts/posts.html`, shared by `index`, `archive` and `search` |
| `{block:PermalinkPage}`, `{block:Permalink}` | `single.html`; a Tumblr page is `page.html` |
| `{block:TagPage}`, `{block:TaggedPage}`, `{Tag}` | `archive.html`, `core/query-title`. "Posts tagged X": a row of a paragraph and the title with `"showPrefix":false` |
| `{block:DayPage}` | `archive.html`, which is also the view of a day, a month and a year |
| `{block:DayPagination}`, `{block:PreviousDayPage}`, `{block:NextDayPage}`, `{PreviousDayPage}`, `{NextDayPage}` | the pagination of `parts/posts.html`. There are no links from day to day |
| `{block:SearchPage}`, `{block:SearchResults}`, `{SearchQuery}`, `{URLSafeSearchQuery}` | `search.html`, `core/query-title` with `"type":"search"` |
| `{SearchResultCount}` | `core/query-total`, inside the query. It says "10 results found" |
| `{block:NoSearchResults}`, `{block:NoPosts}` | `core/query-no-results` |
| `{block:AskPage}`, `{block:SubmitPage}` | a page with Jetpack's Form, for the user to make: name it in the summary |
| `{block:LikesPage}`, `{block:FollowingPage}` | no counterpart |
| none | `404.html`, in the theme's own look |

## The blog

| Tumblr | Block |
|---|---|
| `{Title}` outside a post, `{block:ShowTitle}`, `{block:HideTitle}`, `{BlogURL}` | `core/site-title`, which links to the front page |
| `{Name}` outside a post, the blog's username | no counterpart: the site title. An `@` before it stays off |
| `{Description}` outside a post, `{block:ShowDescription}`, `{block:HideDescription}` | `core/site-tagline` |
| `{PortraitURL…}`, `{block:ShowAvatar}`, `{block:HideAvatar}`, `{AvatarShape}` | `core/site-logo`; a round one gets its radius in `theme.json` |
| `{HeaderImage}`, `{block:ShowHeaderImage}`, `{block:HideHeaderImage}`, `{block:StretchHeaderImage}`, `{block:NoStretchHeaderImage}` | `core/cover`, or a group's background image |
| `{TitleFont}`, `{TitleFontWeight}`, `{TitleColor}`, `{BackgroundColor}`, `{AccentColor}` | presets and styles in `theme.json` |
| `{block:HasPages}`, `{block:Pages}`, with `{Label}` and `{URL}` | `core/navigation` with `core/page-list` in it |
| `{CurrentState}`, `{ExternalState}` | the `current-menu-item` class that `core/navigation` adds |
| A search form | `core/search` |
| Links typed into the theme | `core/navigation-link`, or a paragraph |
| `{block:Twitter}`, `{TwitterUsername}`, social options | `core/social-links` |
| `{block:GroupMembers}`, `{block:GroupMember}`, `{GroupMember…}` | no block lists the authors. On a post: `core/avatar` and `core/post-author-name` |
| `{block:HasFeaturedTags}`, `{block:FeaturedTags}`, `{block:HasRelatedTags}`, `{block:RelatedTags}` | `core/tag-cloud`: the most used tags |
| `{block:HasHighlightedPosts}`, `{block:HighlightedPosts}` | a `core/query` with `"sticky":"only"` |
| `{RSS}`, `/random` | links to `/feed/` and `/random/`, which WordPress 7.2 has itself |
| `/archive` | a page with `core/archives`, for the user to make: name it in the summary. Where the menu has a `core/page-list`, that list shows the page once it is made: no link of its own then, and say so |
| `/ask`, `/submit`, `{AskLabel}`, `{SubmitLabel}`, `{block:AskEnabled}`, `{block:SubmissionsEnabled}`, `{block:SubmitEnabled}` | a link to a page with Jetpack's Form: name it in the summary |
| `{CopyrightYears}`, "Powered by Tumblr" | leave out, or the site title |
| The designer's credit | keep it, as a paragraph in the footer. One that does not show with the options in their default, or is only in an HTML comment, goes into the header of `style.css`, unless its terms ask for a link |
| `{lang:…}`, `{block:English}`, `{block:NotEnglish}` and the same for other languages | the English words |
| `{Favicon}`, `{MetaDescription}`, `{CustomCSS}`, `{MobileAppHeaders}`, `{block:HideFromSearchEnabled}` | nothing: WordPress and its settings do these |

## A post

Post types are post formats. Each post in a loop has the class `format-<name>`, and the body of a single view `single-format-<name>`; a text post has neither style to itself (`format-standard`). **One loop holds every type**, and what differs is styled under that class, in the stylesheet of the block that differs.

| Tumblr | Format | In the post's content |
|---|---|---|
| `{block:Text}`, `{block:Regular}` | none | `{Title}` is `core/post-title`, `{Body}` is `core/post-content` |
| `{block:Photo}`, `{block:Panorama}` | `image` | the first image block; `{Caption}` is what follows |
| `{block:Photoset}`, `{block:Photos}`, `{Photoset…}`, `{PhotoCount}` | `gallery` | the first gallery block |
| `{block:Quote}`, `{Quote}` | `quote` | the first quote block; `{Source}` is its `cite`. `{Length}`, a size by the quote's length, has no counterpart: use the short one, which is what the sample shows |
| `{block:Link}` | `link` | the title, linked to the first address in the content by the starter's `functions.php`; `{Description}` is the content. `{Host}`, `{Author}` and `{Excerpt}` have no counterpart; `{block:Thumbnail}` and `{Thumbnail…}` are `core/post-featured-image` |
| `{block:Chat}`, `{block:Conversation}`, `{block:Lines}` | `chat` | a paragraph per `{Line}`, its `{Label}` or `{Name}` in `strong`. Quotation marks around the line are CSS, in `layouts.md`. `{Alt}` and `{UserNumber}` are `:nth-child()` on `.format-chat .wp-block-post-content > p` |
| `{block:Audio}`, `{block:AudioPlayer}`, `{block:AudioEmbed}`, `{AudioPlayer…}`, `{AudioEmbed…}`, `{RawAudioURL}`, `{ExternalAudioURL}`, `{block:ExternalAudio}` | `audio` | the first audio block |
| `{TrackName}`, `{Artist}`, `{Album}`, `{AlbumArtURL}`, `{block:AlbumArt}` | `audio` | a `core/playlist` in the post shows these, if the author uses one |
| `{block:Video}`, `{Video…}`, `{VideoEmbed…}`, `{block:VideoThumbnail}`, `{block:VideoThumbnails}`, `{VideoThumbnailURL}` | `video` | the first video or embed block |
| `{block:Answer}`, `{block:Answerer}`, `{Question}`, `{Answer}`, `{Asker…}`, `{Answerer…}`, `{Replies}` | none | no counterpart: leave its design out, and say so |

Tumblr shows no title on a photo, photoset, quote, audio or video post. The starter's `core-post-title.css` hides it there for the eye and keeps it for screen readers.

| Tumblr | Block |
|---|---|
| `{Permalink}`, `{RelativePermalink}`, `{ShortURL}`, `{EmbedUrl}` | `"isLink":true` on the title and the date |
| `{PostTitle}`, `{PostSummary}`, `{TweetSummary}`, `{MailSummary}`, `{ShareString}` | `core/post-title`; nothing in `<title>` or in a share link |
| `{block:Date}`, and every date and time tag | `core/post-date`; see Dates |
| `{block:NewDayDate}`, `{block:SameDayDate}` | `core/post-date` on every post |
| `{PostType}`, `{PostTypeNoun}` as a word | `core/post-terms` with `"term":"post_format"`. A text post has none |
| `{PostType}`, `{TagsAsClasses}`, `{PostID}` in a class or an id | `format-<name>`, `tag-<slug>` and `post-<id>`, which WordPress puts on each post in a loop |
| `{block:HasTags}`, `{block:Tags}`, `{TagURL}`, `{TagURLChrono}`, `{URLSafeTag}` | `core/post-terms` with `"term":"post_tag"`; `prefix` and `separator` are attributes. A `#` on every tag: `"prefix":"#","separator":" #"`. More than one space between tags is `\u00a0` in the separator |
| `{NoteCount}`, `{block:NoteCount}`, `{FormattedNoteCount}` | `core/post-comments-count`: the number alone |
| `{NoteCountWithLabel}` | a row of `core/post-comments-count` and a paragraph, "notes", which is not a link; or `core/post-comments-link`, which says "2 comments" |
| `{PostNotes…}`, `{block:PostNotes}`, `{PostNotesURL}` | `core/comments` |
| `{PostAuthorName}`, `{PostAuthorURL}`, `{PostAuthorTitle}` | `core/post-author-name`, with `"isLink":true` |
| `{PostAuthorPortraitURL…}` | `core/avatar` |
| `{PhotoURL…}`, `{PhotoWidth…}`, `{PhotoHeight…}`, `{PhotoAlt}`, `{LinkOpenTag}`, `{LinkCloseTag}`, `{LinkURL}`, `{block:LinkURL}`, `{PhotosetLayout}` | nothing: the image and gallery blocks hold these |
| `{block:HighRes}` | `settings.blocks.core/image.lightbox.enabled` in `theme.json`: a press opens the picture |
| `{block:Exif}`, `{Camera}`, `{Aperture}`, `{Exposure}`, `{FocalLength}` | no counterpart: what the author types in the caption |
| `{block:More}` | nothing: the More block is in the content |
| `{block:Odd}`, `{block:Even}`, `{block:Post…}` with a number | `:nth-child()` on `.wp-block-post`, in `core-post-template.css` |
| `{block:PinnedPostLabel}`, `{PinnedPostLabel}` | no block. A sticky post has the class `sticky` on the first page of the blog |
| `{LikeButton}`, `{ReblogButton}`, `{ReblogURL}` | Jetpack, in a pattern: `<!-- wp:jetpack/like {"showReblogButton":true} /-->` |
| Share links | Jetpack's Sharing Buttons, in a pattern |
| `{block:RelatedPosts}` | Jetpack, in a pattern: `<!-- wp:jetpack/related-posts /-->` |

## Dates

`format` of `core/post-date` is a PHP date format. `{DayOfMonth} {Month} {Year}` is `"format":"j F Y"`. Letters that are words go behind a backslash, and in a block's attributes the backslash is doubled: `"format":"jS M \\a\\t g:ia"`. `facts.json` has this theme's dates as formats, under `dates`, with the backslashes doubled.

| Tumblr | Format | Tumblr | Format |
|---|---|---|---|
| `{DayOfMonth}` | `j` | `{Year}`, `{ShortYear}` | `Y`, `y` |
| `{DayOfMonthWithZero}` | `d` | `{AmPm}`, `{CapitalAmPm}` | `a`, `A` |
| `{DayOfMonthSuffix}` | `S` | `{12Hour}`, `{12HourWithZero}` | `g`, `h` |
| `{DayOfWeek}`, `{ShortDayOfWeek}` | `l`, `D` | `{24Hour}`, `{24HourWithZero}` | `G`, `H` |
| `{DayOfWeekNumber}`, `{DayOfYear}`, `{WeekOfYear}` | `N`, `z`, `W` | `{Minutes}`, `{Seconds}` | `i`, `s` |
| `{Month}`, `{ShortMonth}` | `F`, `M` | `{Beats}`, `{Timestamp}` | `B`, `U` |
| `{MonthNumber}`, `{MonthNumberWithZero}` | `n`, `m` | `{TimeAgo}` | `human-diff`, alone |

Parts of a date in different places or styles are one `core/post-date` each. `{TimeAgo}`, "2 days ago", is `"format":"human-diff"`, which core has: it needs no PHP.

## Between posts and pages

| Tumblr | Block |
|---|---|
| `{block:Pagination}` | `core/query-pagination` |
| `{block:PreviousPage}`, `{block:NextPage}`, `{PreviousPage}`, `{NextPage}` | `core/query-pagination-previous` and `-next`; the wording is `label`. `"paginationArrow":"arrow"` on the pagination adds → and ←, `"chevron"` adds » and « |
| `{block:JumpPagination}`, `{block:CurrentPage}`, `{block:JumpPage}`, `{PageNumber}` | `core/query-pagination-numbers` |
| `{CurrentPage}`, `{TotalPages}` | "Page 1 of 2" is `<!-- wp:query-pagination-numbers {"className":"is-style-page-count"} /-->` in the pagination, after `add page-count`. Change the wording in `functions.php` |
| `{block:PermalinkPagination}`, `{block:PreviousPost}`, `{block:NextPost}`, `{PreviousPost}`, `{NextPost}` | `core/post-navigation-link` |

## Options

- `color:` and `font:` become presets.
- `text:` is plain text in the part that shows it.
- `if:` and `select:` are built in their default. A second layout worth keeping is a file in `styles/`, where colours and type say it all; otherwise name it in the summary.
- `image:` with an empty default is left out. One with a picture as its default uses that picture; a logo becomes `core/site-logo`.

## No counterpart

Leave these out, with the markup around them. `facts.json` lists the theme's under `dropped`, beside some that the tables above give a block or a plugin.

- **Reblogs**: `{block:Reblog}`, `{block:Reblogs}`, `{block:NotReblog}`, `{block:RebloggedFrom…}`, `{ReblogParent…}`, `{ReblogRoot…}`, `{Username}`, `{PostBlogName}`, `{block:IsActive}`, `{block:IsDeactivated}`, `{block:HasPermalink}`, `{block:HasNoPermalink}`, `{block:HasAvatar}`, `{block:isOriginalEntry}`. What is inside `{block:NotReblog}` stays.
- **Likes and follows**: `{Likes}`, `{block:Likes}`, `{block:NoLikes}`, `{block:HasLikedPosts}`, `{block:LikedPosts}`, `{block:Following}`, `{block:NoFollowing}`, `{block:Followed}`, `{Followed…}`, `{block:ShareFollowing}`, `{block:Blogs}`.
- **Sources and submissions**: `{block:ContentSource}`, `{SourceURL}`, `{SourceTitle}`, `{block:SourceLogo}`, `{block:NoSourceLogo}`, `{BlackLogoURL}`, `{LogoWidth}`, `{LogoHeight}`, `{block:Submission}`, `{Submitter…}`.
- **Play counts**: `{block:PlayCount}`, `{PlayCount…}`, `{FormattedPlayCount}`.
- **Tumblr's own**: `{NPF}`, `{Target}`, `{PostTypographyStyles}`, `{NewPostStyles}`, `{Positions}`, `{LivePhoto…}`, `{block:LivePhoto}`, `{block:Options}`, `{block:Hidden}`, `{block:Actions}`, `{block:ShowAdsOnThisPage}`, `{block:NewCta}`, `{block:SupplyLogging}`, `{block:NuOptica…}`.
