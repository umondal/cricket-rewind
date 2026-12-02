// Cricket Rewind — photos taken at (or right after) the matches.
// Every file is on Wikimedia Commons under a free licence. The app loads the photographer and
// licence from Commons at runtime and shows them with each photo.
// Key = moment id. Add a file by its Commons name, without the "File:" prefix.

window.MATCH_PHOTOS = {
  "1975-wc-final": [
    { file: "Prudential Cup.jpg", caption: "The Prudential Cup — the trophy West Indies won at Lord's in 1975 and 1979 — on display at Lord's." },
  ],
  "1979-wc-final": [
    { file: "Prudential Cup.jpg", caption: "The Prudential Cup, retained by West Indies at Lord's in 1979." },
  ],
  "1983-wc-final": [
    { file: "President Giani Zail Singh receiving the Indian cricket team after the World Cup victory.jpg", caption: "President Giani Zail Singh receives Kapil Dev's team after the 1983 win." },
    { file: "Prudential Cup.jpg", caption: "The Prudential Cup, won by India at Lord's on 25 June 1983." },
  ],
  "1992-wc-final": [
    { file: "Imran Khan at the 1992 Cricket World Cup Ceremony.jpg", caption: "Imran Khan (right) and Prime Minister Nawaz Sharif hold the 1992 World Cup trophy." },
  ],
  "2005-edgbaston": [
    { file: "Edgbaston - Aug 2005 - Eng v Aus - Andrew Flintoff - Six! (3764801159).jpg", caption: "Andrew Flintoff hits a six at Edgbaston, taken by a spectator at the 2005 Test." },
    { file: "Edgbaston 2005 - Eng v Aus - Day 3 - Girl in the Crowd - For Boxing Day 2010 (5300453137).jpg", caption: "The Edgbaston crowd on day three, 6 August 2005, as England pushed for victory." },
  ],
  "2011-wc-final": [
    { file: "Wankhede ICC WCF.jpg", caption: "Wankhede Stadium during Sri Lanka's innings in the final, 2 April 2011." },
    { file: "Wankhede Panoramic ICC WCF.jpg", caption: "A panorama of the full Wankhede Stadium during the final." },
    { file: "Icc wc final 2011 indian audience.jpg", caption: "Fans watch the final on television outside an electronics shop." },
    { file: "3 AM celebrations at India Gate, New Delhi after India wins the 2011 Cricket World Cup.jpg", caption: "Celebrations at India Gate, New Delhi, at 3am after the win." },
  ],
  "2019-wc-final": [
    { file: "Englandteamcarrycwctrophy.png", caption: "Eoin Morgan carries the World Cup trophy at Lord's, 14 July 2019." },
    { file: "Englandvictorylap.png", caption: "England's lap of honour after the final." },
  ],
  "2019-headingley": [
    { file: "Root and Stokes walk up to bat, Day 4, 3rd 2019 Ashes Test.jpg", caption: "Joe Root and Ben Stokes walk out at the start of day four, 25 August 2019." },
    { file: "Stokes at the crease.jpg", caption: "Australia's field spread for Stokes, with Root at the non-striker's end." },
    { file: "Travis Head Jack Leach and Ben Stokes 3rd Test of the 2019 Ashes.jpg", caption: "Travis Head looks at Jack Leach and Ben Stokes during the last-wicket stand." },
    { file: "Ben Stokes raising his bat, Ashes 2019.jpg", caption: "Stokes raises his bat at Headingley." },
    { file: "England's Ben Stokes on his haunches, taking in the victory over Australia, on Day 4 of the 3rd Test of the 2019 Ashes at Headingley.jpg", caption: "Stokes on his haunches, taking in the one-wicket win." },
  ],
  "2023-wc-final": [
    { file: "Narendra modi stadium 2023 Final between India and Australia.jpg", caption: "Narendra Modi Stadium during the final, 19 November 2023." },
  ],
  "2015-broad-815": [
    { file: "Trent Bridge Test Match 2015- Stuart Broads sixth wicket (geograph 4601409).jpg", caption: "Stuart Broad's sixth wicket on the first morning, 6 August 2015." },
    { file: "The Final Wicket Falling at The Ashes 2015.jpg", caption: "The final wicket falls at Trent Bridge on 8 August 2015 — England regain the Ashes." },
    { file: "Victory - The Ashes Trent Bridge 2015 (19781753754).jpg", caption: "England celebrate victory at Trent Bridge." },
  ],
  "2017-perry-213": [
    { file: "2017–18 W Ashes A v E Test 17-11-10 Perry (04).jpg", caption: "Ellyse Perry early in her 213*, North Sydney Oval, 10 November 2017." },
    { file: "2017–18 W Ashes A v E Test 17-11-10 general (01).jpg", caption: "A general view of play on day two, with Perry batting." },
    { file: "2017–18 W Ashes A v E Test 17-11-11 Perry (03).jpg", caption: "Perry drives Laura Marsh straight as she nears 200." },
  ],
  "2024-shamar-gabba": [
    { file: "Australia v. West Indies The Gabba Day One first ball Starc to Brathwaite 25 January 2024.jpg", caption: "The first ball of the Test: Mitchell Starc to Kraigg Brathwaite, 25 January 2024." },
  ],
};

window.MOMENTS.forEach((m) => {
  if (window.MATCH_PHOTOS[m.id]) m.photos = window.MATCH_PHOTOS[m.id];
});
