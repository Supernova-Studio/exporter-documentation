# Changelog

All notable changes to this exporter are mentioned here in this file.

## [5.13.0] - 2026-12-07

### Footer time zone

- The footer's last published date now shows a time zone name, such as `UTC` or `CET`. Before, it showed the export server's time, which is UTC, with no time zone.
- New Footer setting `Last published date time zone`: `Viewer's local time` (default), `UTC` or `Custom`.
  - `Viewer's local time` shows the date in each visitor's time zone and date format.
  - `Custom` uses the time zone name in the new `Custom time zone` setting, such as `Europe/Stockholm`, and applies summer and winter time.
- The export engine only has UTC time zone data, so the exported page holds the UTC date. For local and custom time, a small inline script next to the date rewrites it before the footer is drawn. Without JavaScript, or for an unknown custom time zone, the UTC date stays.
- Sites pick up the change on their next publish.

## [5.12.0] - 2026-12-07

### Ask AI panel

- Live documentation shows an `Ask assistant` button to readers the docs server allows to use Ask AI. It opens the Supernova docs agent chat in a floating panel, which stays open while the reader moves between pages. The chat loads only when the panel is first opened.
- The chat gets its tokens through the docs page, from the docs server's `/ask-ai/token` endpoint. Clicking a docs page in the chat opens that page.
- The agent URL comes from Pulsar's `docsAgentUrl()`, so the exporter needs Pulsar 2.12.0 or later.

## [5.11.0] - 2026-12-02

### Easing tokens

- Token blocks show Easing tokens with their value and a curve preview, laid out like Duration tokens. A Hold token shows a step.

## [5.10.4] - 2026-12-02

### Blur tokens in the Grid variant

- A Design tokens block in the Grid variant that shows a blur token no longer fails the export with `Cannot access property value of undefined in expression 'token.value.type'`.

## [5.10.3] - 2026-11-06

### Preview heading navigation

- Include the preview banner's height when scrolling to headings, including when the banner wraps on smaller screens.

## [5.10.2] - 2026-11-25

### Shortcuts with padding but no alignment

- A shortcut whose image has padding but no alignment no longer fails the export with `Switch only supports string and numeric values`. Its image uses the Left layout.

## [5.10.1] - 2026-11-20

### References to libraries that were not imported

- A token that references a variable from a Figma library that was not imported shows the reference badge, with Cloud's tooltip: `Referenced token was not imported` and `Reference: <name>`. A color whose color or opacity part comes from such a library shows `<Part>: <name> (not imported)`. In each theme column the badge follows that theme's value.

## [5.10.0] - 2026-11-20

### Color and opacity references

- A color's reference badge names each of its references on its own line, as Cloud does: `Color: <token>` and `Opacity: <token>`. A color whose only reference is its opacity now gets the badge too. A plain reference still names its direct target.

## [5.9.3] - 2026-11-20

### Colors with their own opacity

- Every see-through color and border color shows its opacity as a one-decimal percent, as Cloud does, e.g. `rgba(51,102,255,25.6%)`, plain colors and plain references included. Shadows keep a 0–1 alpha.

## [5.9.0] - 2026-10-29

### Image backgrounds and padding

- Image blocks and link thumbnails now apply the block's `backgroundColor.value` CSS string to the image container.
- Image container padding uses stylesheet classes for None (0), S (8px), M (16px), and L (24px), without affecting captions or card text.
- Link thumbnails with explicit padding use the image layout (Left by default); older thumbnails without padding or alignment retain their background-image layout.

### Colors with their own opacity

- Token blocks show a reference badge naming the source color of a color with its own opacity, and its opacity as a one-decimal percent, e.g. `rgba(51,102,255,25.6%)`. A plain reference to such a color shows the percent too. Plain colors and plain references to plain colors render as before.

## [2.1.2] - 2022-23-08

### Add \_hide pages

- It is now possible to force-hide pages if they are named with `_`. If group is named with `_`, it will hide all content inside it.

## [2.1.0] - 2022-23-08

### New code blocks

- Code blocks were completely reworked. You can now select from 5 different ways how to render your components, and we have added intergration with codemirror for amazing editing experience. Enjoy!

## [2.0.0] - 2022-23-08

### Welcome private libraries!

- We have completely reworked our sandbox engine and are now able to render private libraries! You can now link your private NPM repositories and render your live components directly in your browser. We have additionally made ton of improvements to many aspects of the documentation.

## [1.48] - 2022-21-07

### Added new token options

- Added option to render tokens as column (1, 2, 3, 4), tables and now stacks

## [1.44] - 2022-21-07

### Content menu improvements

- Content menu will now properly track all headers in viewport
- Introduced logic that also checks for the last header in the viewport and will persist it until new one shows up

## [1.43] - 2022-19-07

### New polished design

- We have polished design of the documentation - everything now has proper spacings, margings, paddings, line heights etc. This is to prepare documentation for customization
- We have introduced several new variants how to render tokens
- We have polished how lists and grids behave

## [1.42] - 2022-19-07

### New Search

- Search was completely rewritten
- It is now possible to search through pages, sections, text
- Results are better formatted and show categories where the result comes from
- It is now possible to invoke search using (cmd/ctrl)+(k)
- It is now possible to clear input using (esc), second (esc) will close search
- If there is no search, first (esc) will close search immediately
- It is now possible to go through results using arrow up, arrow down
- It is now possible to go directly to the result by pressing (enter/return)
- New animation was added to make it feel much nicer :)

## [1.40,41] - 2022-14-07

### Deployment + usability fixes and improvements

- Fixed lot of various issues
- Added option to invoke search by keyboard (cmd/ctrl+k)

## [1.38] - 2022-14-07

### Deployment fixes

- Fixed issue where status could prevent deployment of the docs under certain scenarios

## [1.37] - 2022-06-07

### Markdown fixes

- Markdown will no longer fail build if it fails to download itself
- Prepared base work for private markdowns

## [1.36] - 2022-09-06

### Visual fixes

- Table will no longer scroll if not necessary
- Header Row and Header Column are no longer swapped
- Content menu will no longer show for pages without headers
- Component lists will no longer scroll if not necessary
- Fixed issue where sidebar could not be hidden inside the documentation if that page was not part of the tabbed group
- Removed unnecessary logs

## [1.33] - 2022-26-05

### Hideable version dropdown

- It is now possible to hide documentation version dropdown through documentation settings

## [1.32] - 2022-24-05

### More precise search

- Search will now autoscroll to the specific block instead of going into top of the selected page

## [1.31] - 2022-24-05

### New injection point

- It is now possible to inject custom css and js (or any kind of code / text, really) into the `<head>` block. This gives you even more flexibility than before!

## [1.28-1.30] - 2022-20-05

### Component widgets!

- We have added 3 new widgets: Component health, component checklist and component overview blocks
- Those blocks complement new functionality we are announcing today: System to replace all your spreadsheets!

## [1.27] - 2022-05-05

### Editable React Widgets

- It is now possible to edit React widgets live, and play around with the code
- It is now possible to open React widgets in Codesandbox.io

## [1.27] - 2022-05-05

### Table options

- Tables can now hide borders
- Tables can now highlight header row
- Tables can now highlight header column
- Table cells now have alignment (left, right, center) that applies to all content

## [1.26] - 2022-04-17

### Tables

- Tables will now be generated when used from the cloud editor
- Table configuration is now properly taken into account when generating tables

## [1.25] - 2022-04-07

### Inline links

- It is now possible to generate inline rich text with links
- It is now possible to open links in new tab
- Incorrect links or links to deleted pages are now handled properly (ignored in generation)

## [1.24] - 2022-04-07

### CTA

- Added option to create CTA button that can link to anything you want
- Added better rendering of inline code blocks

## [1.23] - 2022-03-03

### Block variants

- Added option to apply header image to all pages at once by using documentation settings
- Added option to apply header background color to all pages at once by using documentation settings
- Added option to apply header text color to all pages at once by using documentation settings
- Added option to apply header height to all pages at once by using documentation settings
- All header properties that are set through the page configuration will now take precedence over the documentation configuration settings

## [1.22] - 2022-22-02

### Block variants

- Added ability to define block variants. You can now select variant inside editor and access it through `variantKey` property
- Added tab mode rendering variant "pill"

## [1.21] - 2022-22-02

### Custom CSS, Custom Footers

- Added new configuration category - Advanced. This category contains super-powered features that are only available because of the Pulsar engine ❤️
- Added ability to define custom CSS for the entire doc site
- Added ability to change font definition for the site
- Added ability to load additional fonts for the site, and remove default one
- Added ability to define custom Footer using HTML
- Added default font definition (CSS)
- Added default font definition (HTML)
- Added default footer definition (HTML) and default generated footer
- Renamed all configuration sections to make more sense
- Unified CSS definitions to be just one file

## [1.19] - 2022-19-02

### Tab Blocks

- It is now possible to render tab blocks
- Preparation for tables, columns
- Cleanup of some experimental blocks and remnants of the old code

## [1.18] - 2022-19-02

### Previous & Next navigation

- It is now possible to navigate back and forth between pages with new navigation menu
- Added option to enable / disable this behavior
- Removed dynamic health custom blocks and general cleanup - additional functionality like this will be moved to separate repository as submodule when this feature is available globally (spoiler alert :)
- Significantly improved rendering of Figma frames, especially in large, single-image mode

## [1.17] - 2022-18-02

### Bugfixes & improvements

- Rendering of blocks have been heavily improved, all spacings, block paddings etc. was streamlined
- Fixed rendering of (un)ordered lists and numeric lists being incorrectly aligned with design
- Fixed rendering of child blocks (created with tabs) when used alongside lists, will now be exactly aligned with lists, except the bullet point or number
- Foreground and background color of page titles can now be properly configured using both raw values and tokens
- Quotes, Callouts, Texts, Headers and all other blocks with rich text type will properly render soft newlines
- Page headers will properly render soft newlines for both title and description fields
- Quotes will no longer incorrectly offset the first row
- Auto-sized, cented page headers will no longer be too small to fix content
- Added option to show / hide frame titles on figma frames
- Fixed overriden asset titles now properly showing
- When scrolling through side content menu (headers), header will properly scroll to the viewport and won't be obscured be the top header anymore
- Fixed rendering of transparent background for figma frames
- Fixed rendering of transparent background for assets
- Added option to override background colors for frames and assets, also on per-asset basis

## [1.16] - 2022-18-02

### New Search Engine + Rendering improvements

- Exporter now uses Fuse.js to do the search and allows for very good customization of fuzzy searching as well
- Search was fixed to be more precise and allows to find "exact" match, which wasn't previously possible
- Search is now easier to modify and add additional sources of data into it, for example coming from external API when search index is built

## [1.0-1.15] - 2021 - 2022

# <<<<<<< HEAD

> > > > > > > master

### Initial implementation
