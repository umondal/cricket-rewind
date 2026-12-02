# Cricket Rewind

A static web app of memorable cricket moments from 1975 to 2025. It has match photos, scorecards, key stats and player highlights.

## Run it

```powershell
python -m http.server 8123
```

Then open http://localhost:8123. You can also open `index.html` directly in a browser.

## Pages

- **Moments**: a timeline of 76 matches. You can filter them in these ways:
  - by format: Test, ODI, T20I, IPL or Women's
  - by event: World Cups and finals, or matches outside World Cups
  - by decade
  - by searching for a player, team or venue
- **Moment detail**: the story, a scorecard, key numbers, player highlights and, where available, a "From the game" photo gallery.
- **Players**: 77 player profiles. Each has headline career numbers and links to every moment the player features in.
- **By the numbers**: biggest innings, best bowling, fastest scoring, finals won, and counts by decade, format and team.

## Files

- `js/data.js`: moments from 1996 onwards and their players. To add a moment, add an object to `MOMENTS` and add any new players to `PLAYERS`.
- `js/data-classic.js`: moments from 1975 to 2009.
- `js/data-specials.js`: special individual performances outside World Cups (bilateral Tests, women's cricket, the IPL). These scorecards were checked against ESPNcricinfo data.
- `js/data-more.js`: more moments from 1971 to 2024, including Tests, ODIs and the 2017 Champions Trophy final. These scorecards were checked against ESPNcricinfo data.
- `js/photos.js`: photos taken at the matches, keyed by moment id.
- `js/app.js`: the router, the views, the image loader and the photo lightbox.
- `css/styles.css`: the styles, with light and dark themes.

The data files all add to the same `MOMENTS`, `PLAYERS` and `TEAMS` objects.

## Photos

- **Match photos** (`js/photos.js`) are freely licensed files on Wikimedia Commons. The app loads each photographer's name and licence from Commons and shows them with the photo. To add one, find a file on commons.wikimedia.org and add its file name and a caption.
- **Other images** use the lead image of the Wikipedia article named in a moment's or player's `wiki` field. These are Commons files only.
- **Fallback**: if no photo loads (for example, when you are offline), the app shows generated artwork in team colours.

The app does not use press-agency photos, such as the ones on ESPNcricinfo, because they are copyrighted.

## Note on stats

The 32 matches in `js/data-specials.js` and `js/data-more.js` were checked against ESPNcricinfo scorecards. The other moments were written without that check. Career figures for active players (for example Kohli, Stokes and Rabada) can be out of date.
