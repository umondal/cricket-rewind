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
    { file: "Narendra Modi Stadium Ahmedabad.jpg", caption: "Sunset over the stadium on the evening of the final, 19 November 2023." },
  ],
  "2015-broad-815": [
    { file: "Trent Bridge Test Match 2015- Stuart Broads sixth wicket (geograph 4601409).jpg", caption: "Stuart Broad's sixth wicket on the first morning, 6 August 2015." },
    { file: "The Final Wicket Falling at The Ashes 2015.jpg", caption: "The final wicket falls at Trent Bridge on 8 August 2015 — England regain the Ashes." },
    { file: "Victory - The Ashes Trent Bridge 2015 (19781753754).jpg", caption: "England celebrate victory at Trent Bridge." },
    { file: "Trent Bridge Test Match 2015, a barely believable scoreboard - geograph.org.uk - 4608029.jpg", caption: "A barely believable scoreboard: Australia all out for 60 on the first morning." },
    { file: "Trent Bridge Test Match 2015, Alastair Cook leads England on to the field - geograph.org.uk - 4608042.jpg", caption: "Alastair Cook leads England on to the field, 6 August 2015." },
    { file: "Adam Voges - The Ashes Trent Bridge 2015 (20238132330).jpg", caption: "Adam Voges at Trent Bridge on the final day, 8 August 2015." },
  ],
  "2017-perry-213": [
    { file: "2017–18 W Ashes A v E Test 17-11-10 Perry (04).jpg", caption: "Ellyse Perry early in her 213*, North Sydney Oval, 10 November 2017." },
    { file: "2017–18 W Ashes A v E Test 17-11-10 general (01).jpg", caption: "A general view of play on day two, with Perry batting." },
    { file: "2017–18 W Ashes A v E Test 17-11-11 Perry (03).jpg", caption: "Perry drives Laura Marsh straight as she nears 200." },
    { file: "2017–18 W Ashes A v E Test 17-11-11 Perry (06).jpg", caption: "The shot that brought up 200: Perry drives Sophie Ecclestone straight, 11 November 2017." },
    { file: "2017–18 W Ashes A v E Test 17-11-10 Perry, Healy (01).jpg", caption: "Perry (70*) and Alyssa Healy walk off at stumps on day two." },
    { file: "2017–18 W Ashes A v E Test 17-11-11 scoreboard (01).jpg", caption: "The old North Sydney Oval scoreboard late on day three." },
    { file: "Ellyse Perry WTest 2017–18.jpg", caption: "Perry receives her player-of-the-match award from Mel Jones." },
  ],
  "2024-shamar-gabba": [
    { file: "Australia v. West Indies The Gabba Day One first ball Starc to Brathwaite 25 January 2024.jpg", caption: "The first ball of the Test: Mitchell Starc to Kraigg Brathwaite, 25 January 2024." },
  ],
  "2017-harmanpreet-171": [
    { file: "2017 Women's Cricket World Cup (35334447733).jpg", caption: "Rain at Derby: the toss is delayed before the semi-final, 20 July 2017." },
    { file: "2017 Women's Cricket World Cup IMG 2713 (35749680290).jpg", caption: "The big screen shows Harmanpreet Kaur on 51*." },
    { file: "2017 Women's Cricket World Cup IMG 2720 (35301480724).jpg", caption: "The County Ground scoreboard during India's innings." },
    { file: "2017 Women's Cricket World Cup IMG 2726 (36101049026).jpg", caption: "Harmanpreet on 150* — she finished with 171* off 115 balls." },
  ],
  "2014-kohli-adelaide": [
    { file: "Adelaide Oval (19855895440).jpg", caption: "Fans arrive at Adelaide Oval on the first morning of the Test, 9 December 2014." },
    { file: "Adelaide Oval 2014 - view from the hill.jpg", caption: "The view from the hill during the Australia v India Test, December 2014." },
  ],
  "2009-wt20-final": [
    { file: "T20 final 2009.jpg", caption: "Lasith Malinga bowls to Shahid Afridi in the final at Lord's, 21 June 2009." },
  ],
  "2004-sachin-241": [
    { file: "SCG-Beersnake2004-01-04.jpg", caption: "A beer snake in the crowd at the SCG on 4 January 2004, during the Test." },
  ],
  "2020-wt20-final-mcg": [
    { file: "2020 ICC Women's T20 World Cup Final.jpg", caption: "The MCG during the final, 8 March 2020." },
    { file: "2020 ICC Women's T20 World Cup champions.jpg", caption: "Australia celebrate with the trophy after the final." },
  ],
  "2013-johnson-adelaide": [
    { file: "Australia v England (2nd Test, Adelaide Oval, 2013-14).jpg", caption: "The old Adelaide Oval scoreboard on the final day, 9 December 2013." },
    { file: "Australia v England (2nd Test, Adelaide Oval, 2013-14) (11287589675).jpg", caption: "Australia celebrate a wicket on the final morning." },
    { file: "Australia v England (2nd Test, Adelaide Oval, 2013-14) (11287534665).jpg", caption: "Another England wicket falls on day five." },
  ],
  "1882-ashes-born": [
    { file: "DeathofEnglishCricket.jpg", caption: "The mock obituary of English cricket printed after the match, which gave the Ashes their name." },
  ],
  "1933-bodyline-adelaide": [
    { file: "Bodyline 3rd Test Oldfield 01.jpg", caption: "Bert Oldfield is struck on the head by a ball from Harold Larwood, Adelaide, January 1933." },
    { file: "Bodyline 3rd Test Oldfield 02.jpg", caption: "Another view of the moment Oldfield was hit." },
  ],
  "1932-india-first-test": [
    { file: "1932 Indian Test Cricket team.jpg", caption: "The All-India team that toured England in 1932 and played India's first Test." },
    { file: "Mohammad Nissar 1932.jpg", caption: "Mohammad Nissar, who took 5 for 93 at Lord's." },
  ],
  "1930-bradman-334": [
    { file: "Bat used by Don Bradman to score 334 runs in 1930 (9463166854).jpg", caption: "The bat Don Bradman used to make 334 at Headingley, now in the State Library of South Australia's collection." },
  ],
};

window.MOMENTS.forEach((m) => {
  if (window.MATCH_PHOTOS[m.id]) m.photos = window.MATCH_PHOTOS[m.id];
});
