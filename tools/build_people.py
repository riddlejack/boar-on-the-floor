#!/usr/bin/env python3
"""Curate content/drafts/people_raw.json into content/series/people.json. usage: python3 -I build_people.py ROOT"""
import json, os, re, sys, unicodedata
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = json.load(open(f"{ROOT}/content/drafts/people_raw.json", encoding="utf-8"))
OUT = []
USED = set()

def slug(s):
    s = unicodedata.normalize("NFKD", s.replace("ð", "d").replace("Ð", "D")).encode("ascii", "ignore").decode()
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", s.lower())).strip("-")

def P(src, name, alt=(), role=None, clues=None, id=None, extra_eps=()):
    for i in src:
        assert i not in USED, (i, name)
        USED.add(i)
    first = RAW[src[0]]
    eps = sorted({RAW[i]["ep"] for i in src} | set(extra_eps))
    kind = "seen" if any(RAW[i]["kind"] == "seen" for i in src) else "mentioned"
    OUT.append({"k": "person", "id": id or "p-" + slug(name), "name": name, "alt": list(alt),
                "kind": kind, "eps": eps, "role": role or first["role"],
                "clues": clues or first["clues"], "_first": min(src)})

DROP = {
    8: "Kelly s01e01: name Logan mumbles mid-stroke; no real referent",
    20: "Richard s01e03: Kendall's one-line request at the turnstile; thin and not Logan's butler",
    36: "Daniel s01e04: only 'Joyce and Daniel' at a table; husband status is a guess",
    85: "Matt: Fly Guy, indistinguishable from Jonas", 86: "Jonas: Fly Guy, indistinguishable from Matt",
    87: "Dmitri: guest greeted once at Rhomboid", 88: "Tom 'Tom Wams': nickname only, no name fact",
    108: "Coach: nickname only", 120: "Matilda: invented employee in Roman's parody",
    135: "Ewan: only nicknames, no name fact", 205: "Ewan: only nicknames, no name fact",
    139: "Cooper: one of two nephews, indistinguishable", 140: "Clark: one of two nephews, indistinguishable",
    160: "Gabriel: receiving-line name only", 161: "Eduardo: receiving-line name only",
    190: "Peter s02e07: 'Hey, Peter' in passing", 202: "Squiggle: nickname only",
    242: "Raisin: nickname for the President", 268: "Leo s03e03: shouted for once in the panic",
    279: "Margaret: one-line story pitch", 321: "Sarah s03e07: list name, indistinguishable from Orla",
    322: "Orla: list name, indistinguishable from Sarah", 332: "Viola: greets Gerri once",
    358: "Brian Allen: paired brawler, indistinguishable", 359: "Pete Meyers: paired brawler, indistinguishable",
    362: "Crowley: name in a list of lawyers", 363: "Kohlmayer: name in a list", 364: "Bulloch: name in a list",
    365: "Camden: name in a list", 381: "Graham: mourner pair, indistinguishable", 382: "Janet: mourner pair",
    389: "Kevin: named once by Kerry, identity a guess", 390: "Melanie: named once by Kerry, identity a guess",
    408: "Kush: AV team name said once", 416: "Valerie: party guest named once",
    420: "Larry Radford: couple greeted in a toast, no role", 421: "Mary Radford: couple greeted in a toast, no role",
    443: "Billy: newsroom staffer addressed once", 448: "Travis: couple, indistinguishable from Robert",
    449: "Robert: couple, indistinguishable from Travis", 464: "Portia: greeted once, unknown role",
    475: "Claire: asked for messages once",
}
for i in DROP: USED.add(i)

P([0, 336, 391, 447], "Fikret", [], "Kendall's regular driver, from the morning he expects to be made CEO to the morning of his father's funeral.",
  ["When my boss drafted a two-billion-dollar exit from the company, he wanted to keep me, along with his assistant.",
   "I told my passenger twice that he was the man while he rapped along in the back of my car.",
   "I drive Kendall: to the Vaulter meeting at the very start, and to his ex-wife's on funeral morning."])
P([1, 10], "Marianne Roy Hirsch", ["Marianne", "Marianne Hirsch"],
  "Greg's mother, who sends him to New York for Logan's 80th after the theme-park fiasco, then refuses to send him more money.",
  ["I told my son 'fuck the slippers' and to strategize.",
   "I promised to call Marcia so my boy could get into the party, and told him to buy a gift and a grown-up blazer.",
   "Greg used my name to stop Colin hauling him away from the birthday."])
P([2], "Doderick", [], "Theme-park mascot costume Greg is wearing when he throws up through the eyeholes.")
P([3, 62, 119, 151, 298], "Richard Martins", ["Richard"],
  "Member of Logan's household staff, there from the surprise birthday party to the morning of the shareholder meeting.",
  ["In a closing scene I greet a lanky cousin by his short name and am told he goes by something longer now.",
   "Off wasn't good enough: I was supposed to have unplugged the smart speaker before the old man talked succession.",
   "At the 80th birthday my only line was 'Of course', when told to get Logan his coat."])
P([4], "Rennie", ["Renny"], "Shiv's political colleague, handed the poll numbers she won't look at before her father's birthday weekend.")
P([5], "Alessandro Daniels", ["Alessandro", "Daniels"],
  "Kendall's deal adviser, who calls during the birthday party with news that a bank may back a rival bid for Vaulter.")
P([6], "Isla", ["Islay"], "Friend of Kendall's children, upstairs at Logan's 80th birthday party.",
  ["I was upstairs at an 80th birthday party.", "Two children were sent to find me and draw a picture.",
   "I'm a friend of Kendall's kids, waiting in the apartment for the birthday surprise."])
P([7, 28, 40, 54, 64, 80], "Joyce Miller", ["Joyce", "Miller", "Senator Miller"],
  "Shiv's Senate candidate, whose husband's explicit photo ATN runs; she wins anyway, and Shiv leaves her to work for Gil Eavis.",
  ["Nate's man called me a tall glass of tepid water from Albany.",
   "Shiv asked whether my husband's dirty pink asshole would go with the White House.",
   "Shiv said I had 'that Air Force One look' before she defected to Gil's campaign."])
P([9, 67, 116, 316, 460], "Lawrence Yee", ["Lawrence", "Yee", "Larry Yee", "Larry"],
  "Founder of the digital outlet Waystar buys and later guts, a recurring thorn for Kendall; the card wants his full name, surname included.",
  ["My get-well flowers at the hospital were 'not fucking appreciated'.",
   "Roman hailed me as 'King of New York' shortly before Kendall fired me and my whole staff.",
   "I founded Vaulter, and late in the game I'm one of the names Matsson is 'talking to' for US CEO."])
P([11], "Aziz Kahn", ["Kahn", "Aziz Khan"], "Specialist at the Mayo Clinic recommended by PJ as 'the best there is' after Logan's stroke.",
  ["PJ thinks I'm the best there is.", "I work in Minnesota, not New York.", "I'm the Mayo Clinic specialist on the family's list after the stroke."])
P([12], "Ann Wieman", ["Wieman", "Ann Weiman"], "NYU specialist recommended after Logan's stroke; Kendall wants to move his father to her, and Marcia says no.",
  ["Sarah recommended me.", "Kendall wanted to move his father to my hospital, and Marcia said no.", "I'm the NYU specialist on the family's list after the stroke."])
P([13], "PJ", [], "Family contact who recommends the Mayo Clinic specialist after Logan's stroke.",
  ["I'm known only by two initials.", "My pick for the best doctor works in Minnesota, not New York.",
   "I recommended Aziz Kahn at the Mayo Clinic."])
P([14], "Sarah", [], "Family contact who recommends the NYU specialist after Logan's stroke and is asked to call her.",
  ["I was asked to make a phone call to a doctor.", "My recommendation was in Manhattan, while the other was in Minnesota.",
   "I suggested Ann Wieman at NYU."], id="p-sarah-doctor-tip")
P([15, 60, 469], "Dewi Swann", ["Dewi", "Swann"],
  "Long-serving Waystar director: on the nominating committee after the stroke, 'old guard' in the no-confidence vote, and a no vote on the GoJo sale.",
  ["On the speakerphone after the stroke, I explained the plan to split the chairman and CEO roles.",
   "Kendall's plotters lumped me in with the old guard, between a Paul and a Datu.",
   "At the final board vote I said 'First, do no harm' and voted no."])
P([16, 55, 58], "Asha Kahn", ["Asha", "Kahn"],
  "Waystar director on the nominating committee, counted 'rock solid' by Kendall's plotters, who votes against Logan and is fired on the spot.",
  ["My entire contribution to the condolences on the board call was 'Likewise.'",
   "I raised my hand and told the chairman, 'And I see you.'",
   "I'm one of the directors fired with immediate effect, along with Frank and Ilona, after the no-confidence vote."])
P([17, 44], "Eva", [],
  "Senior Waystar and ATN executive, floated as a stopgap CEO after the stroke, who refuses Shiv's request to kill the story about her candidate's husband.",
  ["On the board call I called the final arrangement 'all very exciting'.",
   "I told a strategist she was only in the building because of the name carved on it.",
   "I sent an ATN anchor to the charity ball as Kendall's date."])
P([18, 375], "Dr. Judith", ["Judith", "Doctor Judith"],
  "Logan's doctor, at the hospital after his first collapse and the physician Kendall screams for when his father dies on the plane.",
  ["When the family pushed back on the no-surgery plan, I said it was an excellent department.",
   "Kendall called me a 'lazy fucking bastard' when I couldn't be reached during the CPR.",
   "I'm the Roy patriarch's own physician, known by my first name."])
P([19], "Baird", [], "Gerri's late husband and Shiv's godfather, who was brought to the same hospital as Logan.",
  ["Roman remembers me by an animal.", "My goddaughter is Shiv.", "I was Gerri's husband."])
P([21], "Luanne", ["Luann"], "Helper in Rava's household, called on to get the children out of the door while Kendall tries to talk about the bank.")
P([22], "Pax", [], "Friend of Roman's who recommended his new personal trainer.")
P([23], "Brex", [], "Roman's new personal trainer, signed up for 5:30 sessions.")
P([24], "Mr. Polk", ["Polk"], "Banker at the lender behind Logan's secret $3.25 billion loan, heard on the speakerphone demanding his money back.")
P([25], "Fiona", ["Fi"], "Kendall's assistant while he is acting CEO, told flowers should smell like flowers, not desperation.")
P([26], "Paul", [], "Man Kendall guesses is the 'mutual friend' asking Stewy whether he still has feelings for Rava.",
  id="p-paul-rava-guess")
P([27], "Lucinda", [], "Member of Tom's staff asked to find a place for 'the talented Mr. Greg'.")
P([29, 33, 143], "Joan", [], "Logan's nurse after his stroke, who takes him through physiotherapy and later misses a dose of his medication.",
  ["I took a call meant for the lady of the house, and Marcia made sure everyone knew it wasn't her.",
   "I told my patient 'That is good' and he told me not to patronise him.",
   "I missed a dose of Logan's pills, so Kendall took over the medication 'till we have a system'."])
P([30], "Malaya", [], "Helper Kendall suggests could look after the children; Rava refuses because their son would freak out.")
P([31, 53, 78, 109, 275, 324, 333, 435], "Iverson Roy", ["Iverson", "Ivy", "Ivey"],
  "Kendall and Rava's son, who spoils Thanksgiving by telling his grandfather he has lost the market game.",
  ["I'm searching for the world's biggest carrot for our new giant rabbit.",
   "Sandy's PR team kept a story about my grandfather hitting me for background.",
   "My mother says transitions are hard for me; at Thanksgiving I told Logan he lost, and he grabbed hold of me."])
P([32, 97, 417], "Nathaniel Sofrelli", ["Nate", "Nate Sofrelli", "Sofrelli", "Nathaniel"],
  "Shiv's ex and political operative, strategist to Gil Eavis and later adviser to Jimenez; the card wants his full first name.",
  ["I arranged a background check on Marcia for Shiv.",
   "At the wedding I introduced myself to the groom by my surname and told him the best man won.",
   "Shiv's ex, whom Tom greets by his full first name at the election-eve party."])
P([34], "Lance", [], "Presumed speechwriter Kendall wants Jess to chase about his speech for the charity ball.")
P([35, 52], "Grace", ["Gracie"],
  "Roman's early girlfriend, made to give her number to a waiter at the charity ball and dumped at Thanksgiving for liking a family film.",
  ["I was told there are five bathrooms and I was in the wrong one.",
   "I offered Shiv condolences on a Senate race her candidate had actually won.",
   "Roman dumped me for saying the kids' film was actually pretty good."])
P([37], "Karen", [], "ATN on-air presenter teased in the newsroom about sleeping on her face.",
  ["Someone said I needed to get more sleep.", "I was asked whether I was sleeping on my face.",
   "I'm the ATN presenter teased in the newsroom just before the star anchor asks how he looks."])
P([38, 137, 264, 277, 370, 384, 415, 441], "Mark Ravenhead", ["Ravenhead", "Mark", "Walmart Mussolini"],
  "ATN's star right-wing anchor: host of the charity ball, vetted by Tom over a far-right past, and the name on the shirt of the man who shoves Kendall's daughter.",
  ["I've read a certain dictator's book 'a couple of times', then said I'd only skimmed it.",
   "Asked how I looked before going on, I was told 'Fuckable in an emergency.'",
   "Logan calls me 'the fucking greatest'; Tom is vetting me when the gunshot goes off in the newsroom."])
P([39], "Joseph", ["Joe"], "Logan's helper, shouted for across the Waystar floor to bring the wheelchair.")
P([41, 172, 188, 209, 267, 292], "Bill Lockhart", ["Bill", "Lockhart", "Billy boy", "Bill Lockheart"],
  "Retiring head of parks and cruises who hands Tom the buried cruise files and is later picked as the family's scapegoat for the scandal.",
  ["A colleague said I was what you'd get if Mandela and Santa had a child.",
   "Tom called me 'the big sperm whale, the legend', and fears a trail running from Mo to me to him.",
   "I air-gapped my computer, printed the cruise files and gave Tom two viable options and a death pit."])
P([42], "Kelly", [], "Staffer who knocks to announce the photographer for the retiring cruise chief's farewell shoot.",
  id="p-kelly-photographer-call")
P([43], "Anna Newman", ["Anna", "Newman"], "ATN anchor sent to the charity ball as Kendall's date.")
P([45, 127, 146, 171, 194, 208, 230, 251], "Lester McClintock",
  ["Mo", "Mo Lester", "Lester", "McClintock", "Uncle Mo", "Mo McClintock"],
  "Late head of the cruise division and serial predator, whose nickname is a pun on what he was; the dying source behind Logan's unauthorised biography.",
  ["At my funeral Connor got my name wrong and my widow corrected him.",
   "A senator noted I was called by my nickname over 30 times in emails, but never to my face, not even during my illness.",
   "The cruise cover-ups were filed as my 'aftermaths', and I talked to the biographer from a hospice."])
P([46], "Stephanie", ["Steph"], "Event staffer working with Connor on the charity ball, later called a rock.",
  ["I was told the evening was congealing.", "I was later called a rock.", "I'm Connor's right hand at the RECNY ball."])
P([47], "Juno Hernandez", ["Juno", "Hernandez"], "Honoree introduced at the charity ball for revolutionizing internet radio.",
  ["I was introduced while a son was asking his father about his own job title.", "I revolutionized internet radio and work with local children.", "I'm the honoree welcomed on stage at the RECNY ball."])
P([48, 68, 476], "Stewart Hosseini", ["Stewy", "Stewy Hosseini", "Hosseini", "Stewart", "Stewpot", "Stew"],
  "Kendall's private-equity friend, Sandy's partner in the proxy fight, whose full first name Logan insists on using.",
  ["I guessed Scientology before I heard the real secret about the company's debt.",
   "Logan called me 'the little schmuck who owns such a big chunk of me'.",
   "At the final board vote I was offered the non-exec chair and voted 'Team Ken'."])
P([49], "Sylvester", [], "Contractor Tom hires to shred the cruise-line documents over Thanksgiving.")
P([50], "Carla", [], "Member of Kendall's household staff shouted for in a hunt for coffee beans, though the staff have Thanksgiving off.")
P([51, 99, 252], "Amir", ["Ameer"], "Marcia's son, who arrives late to Thanksgiving as the new head of Animation in Europe.",
  ["Logan says I saw Kendall 'rather damp' on the night of the crash.",
   "My prospects were one of my mother's conditions for coming back to Logan.",
   "I apologised for my lateness in French, and Greg had to ask who I was."])
P([56], "Ilona Shinoy", ["Ilona", "Shinoya", "Ms. Shinoya"])
P([57], "Sarita Shenoy", ["Sarita"])
P([59, 224], "Datu Kassma", ["Datu", "Kassma"],
  "Old-guard Waystar director who wants to wait until all parties are present, then backs Logan in the no-confidence vote.",
  ["Logan later name-dropped me as 'very bullish' and claimed to be on his way to see me in Venice.",
   "Told 'we're voting now', I said, 'In which case, Logan.'",
   "Kendall's plotters wrote me off as old guard, alongside Paul and Dewi."])
P([61, 470], "Paul Chambers", ["Paul", "Chambers"],
  "Old-guard Waystar director who sticks with Logan in the no-confidence vote and, years later, ties the GoJo vote at six to six.",
  ["At the roll call I said I was happy to be there.",
   "Kendall's camp counted me as 'rock' because I don't trust tech.",
   "First-named of the old-guard trio, with Dewi and Datu, who will 'go Logan'."])
P([63], "Noah", [], "Official at the no-confidence board meeting whom Frank cites on procedure for the roll call.", id="p-noah-board-meeting",
  clues=["I sat in on a board meeting that held a roll call for the first time anyone could remember.",
         "Kendall asked me and the general counsel whether proceedings could be halted.",
         "Frank appeals to me by name to justify the roll call."])
P([65, 149], "Romulus Roy", ["Roman Roy", "Roman", "Romulus", "Rome", "Romey"],
  "Logan's youngest son; the card wants the full Latin given name his father reminds him of before the no-confidence vote.",
  ["At theme-park management training I went by the alias Ron Rockstone.",
   "I said I look like a matador, then wavered with my hand half up.",
   "My father used my full given name while I was sniffing my armpit."])
P([66], "Gerri Kellman", ["Gerri", "Kellman", "Gerri Killman", "Killman"],
  "Waystar's general counsel and Shiv's godmother; the card wants her surname, spoken when Frank welcomes her to the no-confidence vote.",
  ["My late husband, Shiv's godfather, was brought to the same hospital as Logan.",
   "I said I was an independent observer, non-voting, and it might not be appropriate to speak.",
   "Frank welcomed me to the board meeting as 'our esteemed general counsel'."])
P([69, 96, 136, 429], "Francis Vernon", ["Frank", "Frank Vernon", "Vernon", "Franky", "Francis"],
  "Logan's veteran lieutenant and Kendall's near-godfather, fired after the no-confidence vote and brought back more than once; the card wants his full name.",
  ["I used to give a future CEO flying lessons in my Cessna.",
   "Logan's nicknames for me include Old Bore Vidal and Sir Talky of Fuckchester.",
   "I raised my hand 'more in sorrow than in anger' and was fired without an exit package."])
P([70], "Alon Parfit", ["Dr. Alon Parfit", "Parfit", "Alon"],
  "Corporate therapist hired to run the family therapy weekend at Connor's ranch.",
  ["Gerri sold me as Harvard Business School, a former Fortune 500 CFO, fresh from a royal client in Brunei.",
   "I opened my first session with a Larkin poem I called 'a little prayer'.",
   "I dived into the shallow end of Connor's pool and smashed my teeth."])
P([71], "Randall Pierce", ["Randall", "Mr. Poison"],
  "Connor's New Mexico neighbour, who owns the next ranch over and drops in for cocktails during the therapy weekend.",
  ["I was told that three bunches of grapes in every hundred break the legal limit.",
   "I'm very big in pesticides.",
   "I was shooed out of Connor's living room because Elvis was in the building."])
P([72], "Janelle", ["Janell"], "Bartender in the New Mexico bar where Kendall stops on the therapy weekend.",
  ["I had no non-alcoholic beer and found sparkling water 'fancy'.",
   "I recognised Kendall and asked if he was visiting his brother.",
   "I tell Kendall the story of the dog with cancer and the man who shot her for three grand."])
P([73], "Tanner", ["Skunkhead"], "Bar regular who once took Connor's money to deal with his dying dog, and later smokes meth with Kendall.",
  ["I argued that you won't crash if you stay high.",
   "I took three grand from Connor and shot his dog in the parking lot.",
   "I'm the bar regular who ends up smoking meth with Kendall."])
P([74], "Chang", [], "Man with a wolf tattoo at the wolf-decorated house where Kendall smokes meth in New Mexico.",
  ["My mom says I was a wolf child.", "A friend calls my mother's story 'salesmanship of her neglect'.",
   "Kendall asks me to do the howl."])
P([75], "Mac", ["Mack"], "The third man at the New Mexico meth house, introduced to Roman by Kendall.",
  ["I'm the last of three names Kendall reels off when Roman arrives.", "Kendall introduces me with 'that's ...'.",
   "I host Kendall at a house full of wolf art."])
P([76], "Leo Lorenzetti", ["Lorenzetti", "Leo"], "Journalist booked to write the 'family reunited' piece about the therapy weekend.",
  ["My angle: 'After the turmoil, the coming together.'",
   "I'd tell 'a family, a dynasty, an American story'.",
   "Gerri lined me up to write about the family weekend at Connor's ranch."])
P([77, 114, 253, 285, 323, 334, 414, 434, 450], "Sophie Roy", ["Sophie", "Soph"],
  "Kendall and Rava's daughter, whose birthday is held in a closed-down theme park and who is later shoved in the street by a man in an ATN shirt.",
  ["My father calls me Wild Honeypie, and I wanted to share my bagel with Megathump.",
   "Four adults argued about their father in my bedroom and were told not to touch my things.",
   "My grandfather closed a theme park so the costumed snowman could be woken for my birthday."])
P([79], "Noah", ["Uncle Noah", "evil Uncle Noah"], "Logan's uncle, invoked by Logan at the therapy weekend and thrown back at him by Kendall.",
  ["Logan began to say what would have happened if anyone had spoken to me like that.",
   "My great-nephew calls me evil.",
   "I'm the Roy patriarch's uncle, brought up at the ranch therapy weekend."], id="p-noah-uncle")
P([81], "Bob Galpin", ["Galpin", "Bob"], "Owner selling Logan a block of local TV stations in the opening scene before Prague.",
  ["Logan had me walked to the elevator with a lower number.",
   "I called 5.3 'a fair price'.",
   "I said of Roman: 'The kid knows. The kid's smart.'"])
P([82], "Angela", [], "Co-founder of the art start-up Dust, who turns Kendall down at the party.", id="p-angela-dust",
  clues=["I was asked to 'spin us through the pitch deck'.", "Kendall found me sniffing at Rhomboid.",
         "I said taking his money would be like marrying Hitler."])
P([83], "Ilhan", [], "Member of the Dust team who introduces the start-up to Kendall and Frank.",
  ["Offered Kendall's sneakers, I said 'I'll trade you.'", "I suggested we talk about funding cycles.",
   "I introduce our art start-up: 'This is Dust.'"])
P([84], "Sharon Peters", ["Sharon"], "ATN anchor who interviews Gil Eavis and raises his wife's suicide.",
  ["Shiv called my opener 'The warmest of ATN welcomes'.",
   "My interviewee called it a hack job set up by Logan.",
   "Gil's reply to my first question was 'Happy to be here.'"])
P([89], "Charlotte", ["the wedding planner"], "Wedding planner Tom blames when the guests' coach won't cross the estate bridge.")
P([90], "Mrs. Wambsgans", ["Tom's mother", "Tom's mom"], "Tom's mother, who arrives happy to have spent a couple of hours watching planes and asks whether Arthur Laffer is coming.")
P([91], "Mr. Wambsgans", ["Tom's father", "Tom's dad"], "Tom's father, who thinks he saw the man from U2 and paid for the wedding wine.")
P([92, 343], "Caroline Alexandra Helena St. John Collingwood",
  ["Caroline Collingwood", "Lady Caroline Collingwood", "Lady Caroline", "Caroline", "Collingwood"],
  "Logan's ex-wife and the mother of Kendall, Roman and Shiv; the card wants the full name, three middle names and all, read out at her Tuscan wedding.",
  ["I asked wedding guests how long they gave the marriage, as a cheeky icebreaker.",
   "I greet my ex-husband's gangly great-nephew as Greg the Egg.",
   "Shiv's wedding is held at my family's estate in England, and at my own wedding I trade away my children's veto."])
P([93, 121, 150, 204, 326, 340], "Tabitha Hayes", ["Tabitha", "Tabs"],
  "Roman's girlfriend, first seen at Tom's bachelor party, who turns down his proposal at the wedding rehearsal.",
  ["I'm pathologically incurious.",
   "I've had more sexual contact with the groom than with my boyfriend.",
   "Roman shortens my name to one syllable, and Greg recognises me from the bachelor party."])
P([94], "Patrick", ["the vicar"], "The vicar running Shiv and Tom's wedding rehearsal at the family church.")
P([95], "Yves", [], "One of the Canadian pension-fund co-investors in Kendall's buyout.")
P([98], "Denis Linton", ["Dennis Linton", "Denis", "Linton", "Denny"],
  "Police and Crime Commissioner, an old acquaintance of Caroline and Logan, introduced to Roman at the wedding reception.",
  ["I knew the bride's parents back when I was doing something even more boring.", "The bride's mother uses a pet form of my first name.", "I'm the local Police and Crime Commissioner at the wedding."])
P([100], "Colin Stiles", ["Colin", "Col", "Stiles"],
  "Logan's bodyman and fixer; his surname only ever appears in a caption, and his first name is the last thing Logan says after forgiving Kendall the morning after the crash.",
  ["The patriarch thanks me with a one-syllable nickname.",
   "I fetch the son for his talk with his father the morning after the crash.",
   "After telling Kendall he is his number one boy, Logan calls out my first name, and the credits roll."], extra_eps=["s03e09"])
P([101], "Ragnar Magnusson", ["Ragnar", "Magnusson", "Ragnar Magnússon"])
P([102], "Sacha", ["Sasha", "Sascha"], "TV presenter in Iceland who interviews Kendall about why he backed out of the bid.")
P([103, 169, 201, 221, 226, 346, 462], "Jamie Laird", ["Laird", "Jamie", "Jaime Laird"],
  "Logan's outside banker and dealmaker, held hostage with Roman in Turkey and later the bitter banker shut out of the GoJo deal.",
  ["As a hostage, playing marry, fuck, kill, I'd marry the general counsel.",
   "I left a yacht quoting Ophelia: 'Goodnight sweet ladies.'",
   "Roman calls me 'the fucking master of leverage'; after the bear hug I advised Logan to sell."])
P([104], "Sarah Kilmartin", ["Sarah", "Kilmartin", "Killmartin", "Sarah Killmartin"],
  "Reporter at the press conference in Japan who questions Roman about liability for the launch accident.")
P([105], "Director Sato", ["Sato", "Mr. Sato"], "Japanese official sharing the press-conference table with Roman, asked whether the company will accept liability.")
P([106], "Paul", [], "Member of Karolina's team who holds the top-ten shareholder list for Kendall's calls.", id="p-paul-pr-team")
P([107], "Nick", [], "Kendall's friend who 'sources' for him; normally Jess speaks to him.")
P([110, 180], "Andrew Dodds", ["Andrew", "Doddy", "Dodds"],
  "The cater-waiter who drowns in the car Kendall crashes on the night of Shiv's wedding.",
  ["A UK coroner is expected to rule my death a misadventure.",
   "A tabloid claims I was punched before the car went into the river; Logan says my family knew I was 'a druggie'.",
   "I unclipped my seatbelt and drowned in Kendall's car after the wedding."])
P([111], "Marianne", [], "Member of the household staff at the summer house whom Marcia sends for candles.", id="p-marianne-summer-house",
  clues=["I'm asked to come up.", "I'm put in charge of candles against a smell.",
         "The lady of the house calls me while greeting her stepson at the summer house."])
P([112, 125, 134, 159, 200, 282, 314, 341, 351, 377, 385, 399, 430], "Cyd Peach", ["Cyd", "Peach", "Syd", "Sid", "the Peach"],
  "Long-time head of ATN, Tom's boss and then his ousted predecessor, whom the family keeps offering up as a scapegoat.",
  ["I'm said to wear slip-ons with a padded sock on long nights, and allegedly I have cloven hooves.",
   "At the Hungary retreat breakfast I offered to eat Tom's sausage.",
   "I run ATN until Shiv has Tom push me out over the network's closeness to Mencken."])
P([113], "Snow Joe", [], "Costumed character at the Waystar theme park whom the children wake at Sophie's birthday.")
P([115, 287], "Steve Cox", ["Steve", "Cox"],
  "TV news anchor who interviews Stewy as he launches the proxy fight and covers the morning of the shareholder vote.",
  ["I call it the media giant's fiftieth anniversary.",
   "I assume a poison pill was waved in my guest's face.",
   "Stewy announces the proxy battle on my show."])
P([117], "Kelly", [], "Gil's campaign staffer who co-wrote a draft with Shiv that won out over Nate's.", id="p-kelly-gil-staffer")
P([118], "Deb", ["Debbie"], "Friend of Tom's mother, cited to the head of ATN as proof he understands the audience.")
P([122], "Stanley", [], "Man showing Greg a cramped flat with a mezzanine bed.")
P([123], "Laurie", [], "Vaulter staffer who calls Kendall a piece of shit during the mass firing; named only in the caption label.",
  id="p-laurie-vaulter")
P([124], "Scott", [], "Vaulter staffer who swears at Kendall during the mass firing; named only in the caption label.", id="p-scott-vaulter")
P([126, 147], "Michelle Pantsil", ["Pantsil", "Michelle", "Pencil"],
  "Author of an unauthorised biography of Logan, whose secret source is a dying cruise-division veteran.",
  ["Logan wondered whether I could be kept busy writing a movie for the next decade.",
   "At a funeral, Connor offered me one line about his early interest in politics.",
   "Greg's cold-open 'pre-meet' is with me, and I offer to keep it on background."])
P([128, 145], "Maria", [],
  "Widow of the dying cruise-division veteran, who keeps Logan's office informed and corrects Connor about her husband's name at the funeral.",
  ["Logan asked for his condolences to be passed on to me.",
   "I wondered whether Logan would like to visit a hospice.",
   "At the funeral I told Connor my husband was asking for Logan before he died."])
P([129, 193, 270, 398, 463], "Sam", ["Rat-fucker Sam", "Ratfucker Sam"],
  "Waystar's in-house investigator and dirty-tricks man, flown to the Hungary retreat to hunt for whoever talked to the biographer.",
  ["I background-checked Tom before he started dating Shiv.",
   "I was to give the spooked cruise accountant 'the talk': endless resources, destroy your life.",
   "Logan names me with a rodent-themed prefix."])
P([130], "Eric Schulman", ["Schulman", "Eric"],
  "Political consultant Connor hires for his presidential run, whom Shiv greets by first name in surprise.",
  ["Shiv called me and my colleague 'serious guys'.", "Connor introduced me in his penthouse with a blender running.", "I'm one of Connor's two new consultants; the other is Bud Henley."])
P([131], "Bud Henley", ["Henley", "Bud"], "The second of the two big-name political consultants Connor hires for his presidential run.",
  ["Shiv warned Willa that consultants like me will 'suck ten million' out of Connor.", "I was introduced to Shiv in Connor's penthouse.", "I'm one of Connor's two new consultants; the other is Eric Schulman."])
P([132], "Chris", [], "Actor in the cast of Willa's play, whom Shiv meets at the bar and goes home with.",
  ["I get my news from comedians and have no screens.",
   "I offered Shiv the resin left in the downpipe.",
   "Shiv told me her relationship is open."])
P([133, 217, 231, 269, 284, 396, 412, 457], "Ray Kennedy", ["Ray", "Kennedy"],
  "Long-serving Waystar executive in parks, the old guard's punchline, and the first name on GoJo's leaked severance list.",
  ["Told to piss in a bucket, I picked the bucket up.",
   "Connor offered me as a sacrifice to go with Elmo and Big Bird.",
   "The video of Roman sobbing at the funeral lectern is thought to have come from my phone."])
P([138], "Brian", [], "Roman's eager partner at theme-park management training.",
  ["I own several high-end racing drones.",
   "I rate the program in the top one or two percent of jobs on Earth.",
   "I know my training partner only as Ron Rockstone."])
P([141], "Jonah", [], "ATN staffer serving as Tom's footstool after losing a bet.",
  ["Tom asks me to confirm that 'we all hate Cyd'.", "It will be my turn to do it to Tom one day.",
   "I lost a bet and became furniture."])
P([142], "Karyn", ["Karen"], "The person who warns the ATN anchor that Tom wants 'the full colonoscopy'.",
  ["I'm named once, by an anchor about to be vetted.", "My warning concerned a colonoscopy.",
   "I tipped off Ravenhead about Tom's questions."])
P([144], "Lucy", [], "Logan's assistant, asked to find Shiv somewhere to sit on her first day at Waystar.",
  ["Right after giving me a job, Logan preps with Kendall for twenty minutes.",
   "I'm asked to solve the problem of Shiv's desk.",
   "I'm Logan's assistant on Shiv's first day."])
P([148], "David Stanton", ["Stanton"], "Pierce News contributor discussing how to explain the ATN gunshot tragedy to children.",
  ["I come on as Shiv and Kendall talk in the evening.",
   "I appear on the rival network's coverage of the ATN gunshot.",
   "I'm a Pierce News contributor."])
P([152, 307, 327, 337], "Maxim Pierce", ["Maxim"],
  "Member of the family that owns PGM, a Brookings man who becomes Connor's political adviser.",
  ["It was my idea that Connor should propose to Willa.",
   "I greeted Connor as the 'Don Quixote of Iowa, tilting at straw polls'.",
   "Connor calls me his Beltway Buddha and his 'intellectual heft'."])
P([153], "Marnie Pierce", ["Marnie"], "Member of the PGM-owning family who welcomes the Roys at Tern Haven and is thought to be leaning 'sell'.")
P([154], "Mark Pierce", [], "Member of the PGM-owning family with a Columbia PhD, studying for a second, who leads the after-dinner stargaze at Tern Haven.")
P([155], "Peter Pierce", [], "Member of the PGM-owning family whom Kendall is assigned to win over at Tern Haven; worried the Roys are barbarians.")
P([156], "Rosa", [], "Cook at Tern Haven who is pressed into having a drink before dinner.")
P([157], "Hank Pierce", ["Hank"], "Forebear of the PGM-owning family whose name is on the house cocktail at Tern Haven.")
P([158], "Timothy Lipton", ["Lipton"], "Supposed author of The Electric Circus, a novel recommended at the Tern Haven dinner that nobody can find on Google.")
P([162, 203, 222, 228], "Eduard Asgarov", ["Eduard", "Asgarov", "Edward Asgarov"],
  "Azerbaijani heir sounded out by Roman as a white knight, who buys a Scottish football club with him and lures him to the ill-fated meeting in Turkey.",
  ["A visitor guessed I was from Stanford; I'm from Baku.",
   "My advice to hostages: don't look at anything, and you're not a witness.",
   "Roman and I bought Hearts as a birthday gift for Logan."])
P([163], "Nia Bayton", ["Nia", "Bayton"], "Founder fresh from an IPO, flirting with Tom at Argestes when Shiv arrives unannounced.")
P([164], "Zell Simmons", ["Zell", "Simmons"], "Comedian hosting the closing roast at Argestes.")
P([165], "Sally-Anne Cordell", ["Sally-Anne", "Sally Anne", "Cordell"],
  "Moderator of the Roy siblings' panel at Argestes; named only in the caption speaker labels.")
P([166, 458], "Hugo Baker", ["Hugo", "Baker", "Big H"],
  "Waystar's comms man for parks and cruises, later head of comms; the card wants the full name he gives on the cruise crisis call.",
  ["I briefed a family on the three Rs: regret, responsibility, remedy.",
   "Promised the scraps from the table would be millions, I barked.",
   "Kendall calls me 'Big H'."])
P([167], "Rhea Jarrell", ["Rhea", "Jarrell", "Rhea Jarell"],
  "PGM's chief executive and Logan's would-be successor; the card wants her surname, which Nan uses as she fires her.")
P([168], "Nancy Pierce", ["Nan", "Nan Pierce", "Nancy"],
  "Matriarch of the family that owns PGM; the card wants the formal first name Rhea and Logan call her.")
P([170], "Keerson", [], "Former cruise dancer from the mid-'90s at the centre of the magazine piece; she refused to sign an NDA.")
P([173, 213], "Hewson", [], "Woman who went overboard from a company cruise ship and was not rescued because she was taken for a stowaway.",
  ["The lawyers call what's said about me 'just innuendo'.",
   "My case is summed up by the phrase 'No real person involved.'",
   "The witness Shiv talks out of the hearings wanted my story told."])
P([174], "Thomas Fisher", ["Fisher"], "Argestes speaker booked on Kendall's schedule for 11 the next morning.")
P([175], "Philip Cleave", ["Phillip Cleave", "Cleave"],
  "Photographer brought along to shoot Logan's condolence visit to the family of the waiter who drowned.")
P([176], "Max", [], "PR fixer who meets the Roys outside the drowned waiter's family home and drafts press comments.")
P([177], "Paul Dodds", ["Paul"], "Uncle of the drowned waiter, who shows Logan and Kendall into the lounge and makes the teas.",
  id="p-paul-dodds-uncle")
P([178], "Steve Dodds", ["Steven Dodds", "Steven", "Steve", "Stephen"], "Father of the drowned waiter, who receives Logan's apology in his lounge.")
P([179], "Theresa Dodds", ["Theresa", "Teresa"], "Mother of the drowned waiter, who offers Logan tea or coffee during his apology visit.")
P([181], "Kenneth Chan", ["Chan", "Kenneth"], "Outside lawyer leading Tom's interview about the cruise scandal.")
P([182], "Stefan Strauss", ["Strauss", "Stefan"], "The quieter of the two outside lawyers who interview Tom about the cruise scandal.")
P([183], "Serge", [], "A pilot on Logan's roster, off rotation for the London flight.")
P([184], "Leo", [], "Greg's desk neighbour at the office, cited in his bid for a corner office.", id="p-leo-greg-desk")
P([185, 310, 338], "Rory", [], "Caroline's partner before her second marriage, whom Roman describes as canoe-shaped.",
  ["My partner's children say I roll 'tobacco and hash monstrosities'.",
   "I was supposed to move in with their mother five months before she announced another wedding.",
   "Caroline consulted me on her vote and insists I'm actually rather clever."])
P([186, 195, 454], "Sally-Anne", ["Sally Anne", "Sally"],
  "Logan's former girlfriend from 'the summer of the horses', for whom he bought a harp; she turns up at his funeral.",
  ["Gerri cites me as proof that the boss's crushes pass.",
   "I was given a harp I didn't know how to play.",
   "At the funeral, Caroline introduced me to Kerry as 'my Kerry, so to speak'."], id="p-sally-anne-logan-ex")
P([187], "Jack", ["the Ulsterman", "Jack the Ulsterman"], "Wavering four-percent shareholder Logan courts at Cheltenham races.",
  id="p-jack-ulsterman")
P([189], "Edward", [], "Owner of the Mayfair 'hell hole' where one of the Roy brothers spent the evening in London.")
P([191], "Jennifer", ["Jen"], "Actress in Willa's play whom Kendall picks up after the preview and flies to Scotland.")
P([192, 207], "James Weissel", ["Weissel", "Jim Weasel", "the weasel", "Mr. Weaselman", "James Wiesel"],
  "Former cruise-division accountant who refuses every offer to stay quiet and goes on TV as the whistleblower.",
  ["I turned down five, ten and then twenty million dollars without flinching.",
   "I explained on television what 'No Real Person Involved' meant.",
   "Logan's people mangle my surname into an animal."])
P([196], "Helen Elspeth Roy", ["Helen", "Helen Roy"],
  "Logan and Ewan's late mother, toasted by Rhea in Dundee and honoured in the name of the college unveiled there.")
P([197, 293, 339], "Rose", ["Rose Roy"], "Logan's late little sister, whose name Shiv and Kendall feed into Rhea's toast to unsettle him.",
  ["Delirious with an infection, Logan didn't want me to see the dead cat.",
   "A podcast about the family's curse names me, and Kendall's PR aide doesn't know who I am.",
   "Ewan tells my brother that all those years blaming himself for me were misplaced."])
P([198], "Peter Magillan", ["Magillan"], "Old acquaintance Logan is startled to spot among his surprise-party guests in Dundee.",
  ["Logan drops an expletive between my first and last names.", "Mine is the first name Logan sputters when the lights come up.", "Logan spots me at the party alongside Cyd and Jeff Greenway."])
P([199], "Jeff Greenway", ["Greenway"], "Guest Logan spots at his surprise party in Dundee.")
P([206], "Susan Vardy", ["Vardy", "Susan"], "TV interviewer who hosts the cruise whistleblower's exclusive.")
P([210], "Katherine Gilliard", ["Gilliard", "Senator Gilliard"], "Senator who, with Gil Eavis, may call the cruise hearings, and through whom the committee finds the surprise witness.")
P([211], "Ed Roberts", ["Roberts", "Senator Roberts"], "Friendly senator on the cruise committee who praises a cruise he took with his wife.")
P([212, 294], "Kira Mason", ["Kira", "Keira", "Keira Mason", "Mason"],
  "Former cruise entertainment manager and victim whom Shiv talks out of testifying at the Senate hearings.",
  ["I wanted the stowaway story told.",
   "I expected an unofficial chat with the incoming CEO and got the chairman's daughter instead.",
   "Mine is the first victim's name Kendall reads out in his hijacked moment of silence."])
P([214], "Dave", [], "Roman's security man in Turkey, who walks out just before the delegation is taken at gunpoint.", id="p-dave-security")
P([215], "Kadir", [], "Turkish associate who tells Roman's party to go with the armed men; named only in a caption speaker label.")
P([216, 227], "Zeynal", [], "The Azerbaijani president's son-in-law, the real power behind the sovereign wealth fund Roman pitches in Turkey.",
  ["Roman pictured me with a 3 a.m. scotch, saying 'see you in the morning'.",
   "During the raid there is still 'some interest in the deal' because I am here.",
   "I married the president's daughter and now matter more than Eduard."])
P([218], "Elsa", [], "Member of the Waystar executive floor whom Laird would 'fuck' in a hostage game of marry, fuck, kill.")
P([219], "Paddy", [], "Hearts player praised at the training session Roman addresses.")
P([220], "Don Grundham", ["Grundham"], "Man from the Institute for a Competitive America who greets Connor in Washington.",
  ["I greet Connor with 'God bless you, sir.'", "I coined 'Con-heads'.", "I work for the Institute for a Competitive America."])
P([223], "Philippe Layton", ["Phillipe Layton", "Philippe", "Phillipe", "Layton"],
  "Major Waystar shareholder who phones Logan during Greg's testimony and says the sacrifice should probably be Logan himself.")
P([225], "Michelle", ["PR Michelle"], "Publicist who sends Connor the roundup of reviews for Willa's play.", id="p-michelle-publicist")
P([229], "Julius", [], "Crewman driving Tom and Shiv's boat in search of the perfect cove.")
P([232, 247, 272, 291, 299], "Lisa Arthur", ["Lisa", "Arthur", "Lis"],
  "Celebrated lawyer who turns down Shiv and represents Kendall in his whistleblower case until he fires her.",
  ["I don't do requests because I'm not a DJ.",
   "I'm working on a 'Queen for a Day' situation, and my client calls me the Regal Legal Eagle.",
   "Kendall dropped me as 'a toxic person' after his first interview with prosecutors."])
P([233, 300], "Keith Zigler", ["Keith", "Zigler"],
  "Member of Kendall's star lawyer's team, who plays the prosecutor in his mock interview.",
  ["My one word at Rava's apartment was 'Eminently.'",
   "Kendall greeted me and my colleague as 'Team Genius'.",
   "In the rehearsal I asked how the illegal payments were made, approved and by whom."])
P([234, 262, 313, 318], "Berry Schneider", ["Berry", "Barry", "Schneider"],
  "High-profile publicist who pitches to Kendall in Rava's living room and runs his PR during his rebellion.",
  ["At Kendall's birthday party my one-word answer to his siblings was 'VIP'.",
   "I said some jobs are money jobs and some are heart jobs.",
   "I came to Rava's apartment with five points and barely got to make them."])
P([235, 257, 312, 317, 330, 344], "Comfry Pellits", ["Comfry", "Comfrey", "Comfrey Pellits", "Pellits", "Comf"],
  "Kendall's publicist during his rebellion, who takes over his media monitoring from Greg and becomes Greg's date at the Tuscan wedding.",
  ["I spent a week sourcing He-Man lunchboxes that were then cancelled.",
   "I told a nervous young man he has normal wrists.",
   "I warned Greg I might have to brief against him, 'targeted rather than terminal'."])
P([237, 244, 271], "Remi", ["Remy"], "Hanger-on in Kendall's entourage during his rebellion, who arrives promising 'Big things'.",
  ["I warned that Kendall's Waystar access pass might be cancelled.",
   "I was airdropped a little shopping list and told to come back stat.",
   "Kendall threatened to hurdle the Waystar gates and have me film it."])
P([238], "Layo Upton", ["Layo", "Upton"], "Aggressive lawyer floated as the 'scorched earth' choice; Logan settles on him.",
  ["Hiring me would tell people the client was going scorched earth.", "I was the 'tough bastard' alternative to a famous woman lawyer.", "Logan's last words before the credits roll are 'Let's get' me."])
P([239], "Bhavick", ["Bhavik"], "The U.S. Attorney General, whom Gerri says 'we all love'.")
P([240], "Marilyn", [], "The 'prickly' Deputy Attorney General who likes to think she's a straight-shooter.")
P([241, 273, 348], "Josh Aaronson", ["Josh", "Aaronson", "Arenson", "Josh Arenson"],
  "Activist investor whose stake decides the proxy fight; he hosts Logan and Kendall on his island, where Logan nearly collapses.",
  ["My daughter's fever moved the meeting to my island.",
   "I've lost ten percent of my stake: $350 million.",
   "Kendall's planned birthday guests included me and Henry Kissinger."])
P([243, 376, 471], "Simon Edgerton", ["Simon", "Edgerton"],
  "Waystar director whom Shiv counts as locked for the GoJo sale.",
  ["Hugo suggested the family's statement after the death could come from Frank, from me, or from the board.",
   "Logan's people had me lined up on the board as the news of the interim CEO leaked.",
   "I was first on Shiv's list of locked votes after herself."])
P([245], "Lia", ["Leah"], "Law-student friend Greg asks for advice in his borrowed apartment.")
P([246], "Oliver Noonan", ["Noonan", "Oliver"], "Lawyer paid by Waystar who turns up to represent Greg on Gerri's say-so.")
P([248, 289, 331, 474], "Sandi Furness", ["Sandi", "Sandy's daughter"],
  "Sandy's daughter, his mouthpiece in the proxy fight and later a Waystar director voting with him for the sale.",
  ["Stewy thought a little tug might make me 'somewhat foldable'.",
   "Visiting Kendall's apartment 'wasn't terribly convenient'.",
   "I'm 'the one who can talk', and I win my father a fourth board seat."])
P([249], "Celeste", [], "Marcia's adviser, who handles the money side of her terms for returning to Logan.")
P([250, 283, 290], "Roger Pugh", ["Pugh", "Roger"],
  "Ewan's anti-capitalist lawyer and friend of 55 years, lent to Greg and later dropped by him.",
  ["My priority two: expose the structural contradictions of capitalism.",
   "I told my new client he was 'our little wedge'.",
   "I'm helping Ewan leave his estate to Greenpeace."])
P([254], "Tana", [], "Journalist who records Kendall's lunch interview in a cold open; named only in the caption labels.")
P([255], "Sophie Iwobi", ["Iwobi", "Sophie"], "Late-night comedian whose show mocks Kendall and whom he is booked to appear with.")
P([256, 319], "Reece", ["Reese"], "Fixer in Kendall's entourage who can get anything, from wristwatches to drugs.",
  ["I told a man his phone was a widget any janitor has.",
   "Kendall sent Matsson to my 'candy store'.",
   "I talked Greg into the $40,000 watch."])
P([258], "Davis", [], "ATN Business producer prepping Roman for an interview with 'family stuff' at the end.")
P([259], "Dylan", [], "Writer on the late-night comedian's show whom Kendall seeks out backstage.")
P([260], "Pat", [], "Lampoon acquaintance of Kendall's who knows the comedy writer Dylan.")
P([261], "Noah", [], "Someone Kendall wants called to write him jokes for his late-night appearance.", id="p-noah-jokes")
P([236, 263, 281, 297, 302], "Michelle-Anne Vanderhoven", ["Michelle-Anne", "Michelle Anne", "Vanderhoven"],
  "White House aide offered to the Roys in place of the President, whom Logan calls 'the babysitter'.",
  ["I raised a toast 'To the republic!' at the Future Freedom Summit.",
   "I said the President worries a turd in Wisconsin will hurt him in Iowa.",
   "Logan called me the pantsuit barnacle."])
P([265, 303], "Dave Boyer", ["Boyer", "Vice President Boyer"],
  "The vice president and presumed front-runner, passed over at the Future Freedom Summit.",
  ["My appearance on ATN was credited with getting the President's message to Latino voters.",
   "A rival once called me 'Martin Van Boring'.",
   "Logan asked me to bring him a Coke late at night."])
P([266, 347], "Rex Hendon", ["Hendon", "Rex"],
  "Lawyer whose number is passed to a panicking Tom, and who later handles Caroline's revision of her divorce deal with Logan.",
  ["My number was passed on 'by a friend', and the caller broke off to take Greg's call.",
   "My firm's receptionist answers with three surnames, one of them mine.",
   "I'm Caroline's lawyer, handling the antiquated arrangements that sink her children's coup."])
P([274], "Kitty", ["Kitty Aaronson"], "The activist investor's young daughter, whose fever is the reason for the island meeting.",
  ["I was in bed an hour before I was heard giggling.",
   "My fever meant the visitors had to come to my father.",
   "I'm the daughter of the investor whose vote decides the proxy fight."])
P([276], "Justin Albescu", ["Albescu", "Mr. Albescu", "tattoo man"],
  "'Tattoo man', who had Kendall's initials tattooed on his forehead at Kendall's New Orleans bachelor party and asks a million dollars for photos.",
  ["After four years I had the design removed to improve my employment potential.",
   "I met a bachelor party on Bourbon Street.",
   "Logan says he has me 'in the tank'."])
P([278], "Wanda", [], "Producer in Ravenhead's story meeting who tells Shiv he only discusses editorial with Cyd or Logan.",
  ["I floated a story about a school bus.",
   "I police who may talk editorial with the anchor.",
   "I'm Ravenhead's producer."])
P([280, 325, 329], "Laurie", ["Lawrie", "Lori"],
  "Gerri's date and companion at the Tuscan wedding, an ex-DOJ man who worked the Arthur Andersen prosecution.",
  ["Roman imagined me firing up a motorized bath chair.",
   "I was floated as the source of good news from the Justice Department.",
   "Roman chanted my name three times at the wedding, feigning jealousy."], id="p-laurie-gerri-date")
P([286], "Bianca", [], "Nanny to Kendall's children, overruled on whether the rabbit can eat a bagel.",
  ["I pointed out that the doctor does people.",
   "I looked it up: rabbits aren't supposed to eat bagels.",
   "I'm Kendall's nanny, and I report that the rabbit is sick."])
P([288], "Maya Bernard", ["Maya"], "Waystar's proxy solicitor, who reports the shareholder vote too close to call and urges a settlement.",
  ["Some shareholders won't vote until they hear from the founder.",
   "I 'would strongly urge' a settlement.",
   "I'm the proxy solicitor on the morning of the vote."])
P([295], "Kelly Robinson-Kellis", ["Kelly", "Robinson-Kellis"], "Cruise victim whose name Kendall shouts after his microphone is cut at the shareholder meeting.",
  ["My surname is double-barrelled.", "I'm the third victim Kendall names.",
   "Kendall shouted my name without a microphone."])
P([296], "Iris Versppuci", ["Iris", "Iris Vespucci", "Vespucci"],
  "Cruise victim named by Kendall in his moment of silence at the shareholder meeting, between two others (caption spelling).",
  ["The captions spell my surname oddly.", "My name came just before the mic screeched.",
   "I'm the second victim Kendall names."])
P([301, 387], "Ron Petkus", ["Petkus", "Ron"],
  "Big-money Republican donor who hosts the Future Freedom Summit and gives an impromptu eulogy at Logan's wake.",
  ["Gossip says I once blew my son's archery instructor.",
   "Roman calls me a kids' entertainer.",
   "I told my summit guests the next president was somewhere in the room."])
P([304], "Rick Salgado", ["Salgado", "Rick"], "Republican presidential hopeful at the Future Freedom Summit who courts Shiv by offering to make her CEO.")
P([305], "Jeryd Mencken", ["Mencken", "Jeryd", "Congressman Mencken"],
  "Populist congressman who wins the Roys' backing at the Future Freedom Summit; the card wants the unusual first name first spoken there.")
P([306], "Pete", ["Panhandle Pete"], "Connor's Oklahoman superfan, who pitches Connor to the summit's host as a candidate.", id="p-pete-panhandle")
P([308], "Glyn", ["Glynn"], "British guest at the Future Freedom Summit who breaks the news of Caroline's wedding to Roman.")
P([309, 328, 342, 388, 453, 466], "Peter Timothy Munga Munion", ["Peter Munion", "Munion", "Peter", "Peter Onion", "Peter Onions"],
  "Caroline's English second husband, a care-home investor angling for a peerage, married in Tuscany.",
  ["My two middle names were read out by the officiant.",
   "I misunderstood a conversation about a free wheel and volunteered to push the coffin.",
   "Logan calls me 'the seat sniffer'; Roman calls me a crooked-toothed turnip man."])
P([311], "Steven", ["Stephen", "Steve"], "Tom's prison consultant, whose advice shapes his 'training' breakfast.",
  ["I told a client the place upstate might be full.", "I advised a client on what the food is like inside.", "I'm Tom's prison consultant."], id="p-steven-prison-consultant")
P([315, 446], "Gregory John Hirsch", ["Greg", "Greg Hirsch", "Gregory Hirsch", "Gregory"],
  "Logan's gangly great-nephew and Tom's sidekick; the card wants the full name, middle name included, that Tom uses when he spots a crush.",
  ["Matsson gives me a rhyming nickname on election night.",
   "I introduced myself at a party as 'not going to prison'.",
   "I asked out Kendall's publicist and she said yes."])
P([320], "Gary", [], "Rava's new partner, whom Kendall deliberately calls Kevin.")
P([335], "Marco", [], "Logan's chef at the Tuscan villa, whose cooking Kendall declines.",
  ["The estranged son was asking all about the menu and me.",
   "The patriarch says it seems a shame to skip my food.",
   "I'm Logan's chef in Tuscany."])
P([345], "Larry Vansitart", ["Vansitart", "Vansittart", "Larry"],
  "Financier whose private jet lands near the Tuscan wedding, signalling that Matsson is looking for financing.",
  ["My plane landed at La Dante.", "My presence suggests an all-stock deal needs financing.",
   "Shiv says I'm in Switzerland with Matsson."])
P([349], "Bridget", ["Bridget Random-fuck"], "Greg's date at Logan's last birthday party, removed after a guest-bedroom encounter and a social-media post.")
P([350, 369, 403, 459], "Cyrus Tellis", ["Tellis", "Telly", "Telly Bear", "Cyrus"],
  "The siblings' banker and strategy adviser, from their bid for PGN to the fight over the GoJo sale.",
  ["I'm accused of jerking it to my yacht catalog and of going to Harvard Business School.",
   "I'm cited as saying the buyer can't go above 192.",
   "Kendall greets me with 'jelly, belly'."])
P([352], "Bun Pierce", ["Bun", "Bun Mountford"], "Member of the PGN-owning family tagged on Instagram at Logan's birthday, tipping the siblings off to Logan's deal.")
P([353, 400, 425, 433, 451], "Daniel Jimenez", ["Jimenez", "Dan", "Daniel"],
  "The Democratic presidential nominee whose defeat ATN calls for Mencken on election night.",
  ["I'm said to expect to be tap dancing across a Great Lake.",
   "Shiv is accused of snaking with my transition team.",
   "Kendall called me on election night; I said I was 'confident, but terrified'."])
P([354], "Marlinda", ["Malinda"], "Acquaintance Tom bumped into, whose questions push him to tell Shiv about his drink with Naomi.")
P([355], "Gillian", ["Jillian"], "Guest at Logan's last birthday offered by Kerry as consolation for the absent cardinal.")
P([356], "Jamie Pierce", ["Jamie"], "Member of the PGN-owning family whose divorce Nan cites as a reason to sell for the best price.")
P([357], "Anne Pierce", ["Anne"], "Member of the PGN-owning family whose 'disaster in Maine' Nan cites as a reason to sell.")
P([360], "Kerry Castellabate", ["Kerry", "Castellabate"],
  "Logan's assistant and girlfriend, whose anchor audition tape is watched for laughs; the card wants the surname she says on the tape.")
P([361], "Gretchen Yung", ["Gretchen", "Yung"], "Top divorce lawyer Tom retains, leaving Shiv's first choice conflicted out.")
P([366], "Sara", [], "Assistant on Tom's side who confirms all five of Shiv's divorce lawyers are tied up; Tom blames her for 'a mistake'.",
  id="p-sara-tom-assistant")
P([367], "Sergio", [], "Tom's driver, ordered to halt the car when Greg reports Logan is on the ATN floor.")
P([368], "Sylvia", [], "Willa's mother, at the wedding rehearsal while Willa is missing.")
P([371], "Martyn", ["Martin"], "Gerri's companion at Connor's wedding, who excuses himself just before Roman tells her she's out.",
  ["The youngest son ostentatiously declined to make jokes about me.",
   "I excused myself the moment he came over.",
   "I brought the general counsel to Connor's wedding on the day she was fired."])
P([372], "Beth", [], "Staffer at Connor's wedding told the cake may be displayed but not served.",
  ["My only words were 'Okay', twice.", "I was told the wedding cake was inadequate.",
   "Connor didn't want me letting anyone see the cake's internal qualities."])
P([373], "Julie", [], "Staffer at Connor's wedding whom Willa asks to take the siblings to the private area upstairs.",
  ["Roman asked if I was the one being talked about.", "I was told to help three guests get upstairs.",
   "The bride asked me to hide the groom's siblings on the second floor."])
P([374], "Olivia", [], "Greg's date at Connor's wedding, who asks whether his great-uncle will make it.",
  ["I asked 'Everything all right?' after a phone call.",
   "My question about whether his uncle was 'making it' landed at the worst moment.",
   "I'm Greg's companion at Connor's wedding."])
P([378], "Dr. Sharon Hasford", ["Sharon", "Dr. Hasford", "Hasford"],
  "Shiv's obstetrician, who phones with good amniocentesis results the morning after Logan's death.",
  ["I asked about spotting and bleeding.", "I said I was thinking of my patient 'at this time'.",
   "I call the patriarch's daughter with her pregnancy results."])
P([379], "Davina", [], "Someone at Shiv's obstetrician's practice who will book her 20-week scan.",
  ["I'm mentioned once, on the phone, on the day of the wake.", "I'll reach out to make an appointment.",
   "I'm booking Shiv's 20-week scan."])
P([380], "Juliet", [], "Hugo's estranged daughter, who sold Waystar stock just before Logan's death was public.",
  ["My father says we hardly talk.", "My father's furious voicemail accuses me of using a strap-on on him.",
   "I'm Hugo's daughter, and my stock sale was suspiciously well timed."])
P([383], "Penelope", ["Penny"], "Mourner who offers Kendall condolences at the door of Logan's wake.",
  ["I'm thanked by a nickname.", "I said 'So sorry, Kendall.'",
   "I arrive at the wake just as an ATN anchor pays his respects."])
P([386, 394, 422, 445, 467], "Oskar Guðjohnsen", ["Oskar", "Oskar Gudjohnsen", "Gudjohnsen", "Guðjohnsen", "Gudjohnson"],
  "Matsson's number two at GoJo, who leads the sauna chant and talks loudly through a moment of silence.",
  ["I was said to be 'moon-beamed on edibles', and loved it when the boss threatened to fire me.",
   "Some say I keep the list of names; some say the comms chief does.",
   "I chanted 'Sauna! Sauna!' until the Americans went in."])
P([392], "Bastian", [], "Member of Roman's new 'Romey A-Team', sent to fetch Shiv.")
P([393, 423, 455, 468], "Ebba", [],
  "GoJo's head of comms, the ex to whom Matsson sent frozen blood, who leaks the inflated India subscriber numbers.",
  ["My boss called me an estrogen air freshener.",
   "I'm 'the only PR person in the world who hates talking to people'.",
   "Matsson repeatedly sent me bags of his frozen blood."])
P([395, 424], "Andreas Bloc", ["Andreas", "Bloc", "Andreas Block"],
  "GoJo's deputy of comms, a former Olympic ski jumper mocked by the Waystar side.",
  ["The comms chief says lobbying is more my arena.",
   "Hugo says I blew a seven-point lead.",
   "A Waystar man said I nearly got bronze at Sochi and shouted 'Tuck!'"])
P([397], "Mark Rosenstock", ["Mark", "Rosenstock"], "Waystar executive who calls GoJo 'insular, weird, brutal' and is second on the leaked severance list.")
P([401], "Angela", [], "Crew member on an old promo shoot, called over in the footage to take the shine off Logan's face.",
  id="p-angela-promo-shoot",
  clues=["I'm only heard about in old footage.", "A director asks whether I'm nearby.",
         "My job is to take the shine off the patriarch's face."])
P([402], "Sarah", ["Sara"], "Shiv's assistant, who books her empty rooms so she can cry.", id="p-sarah-shiv-assistant")
P([404], "Joy Palmer", ["Joy", "Palmer"], "Head of the film studio, fired by Roman at their first meeting after raising ATN's coverage of Mencken.")
P([405], "Jade", [], "Producer of the Living+ launch, taking Kendall's orders about analysts, softballs and lighting.")
P([406], "Lana", [], "Staffer put with Hugo on the analyst double check before the Living+ launch.",
  ["I'm paired with the PR chief.", "My job is checking who's confirmed.", "Analysts are my beat before the launch."])
P([407], "Raj", [], "Friendly analyst Kendall wants primed with softballs, who instead asks about Matsson's tweet.")
P([409], "Denny", ["Danny"], "Production lead asked to build a stage house overnight for the Living+ launch.")
P([410], "Peter", ["Pete"], "Parks finance man pushed by Kendall to inflate the Living+ projections.", id="p-peter-parks-finance")
P([411], "John", [], "Technician told to cue the cloud effect on the Living+ launch morning.", id="p-john-cloud-cue")
P([413], "Tomas", ["Tomás", "Thomas"], "Researcher commissioned to dig up dirt on Matsson.",
  ["I was asked for 'undue diligence'.", "I was told objecting to my job title was 'unbecoming'.",
   "I'm the 'deputy rat-fucker' on the Matsson job."])
P([418], "Len", [], "Media figure at Shiv and Tom's election-eve party who trades insults with Tom.",
  ["Kendall's toast says I giveth and I taketh away.", "I call the host a 'foul news demon'.",
   "Tom calls me an asshole the moment I've gone."])
P([419], "Carly Flight", ["Carly", "Flight"], "Podcaster at the election-eve party.",
  ["Guests should be careful what they say around me.", "Shiv reports that I loved Matsson.",
   "I'm the Pod Goddess."])
P([426], "Scott Sailer", ["Scott", "Sailer"], "Guest at the election-eve party who needles Tom about his future after the deal.",
  ["'Maybe I heard wrong.'", "I asked the host where he's headed.",
   "I heard Tom may be headed elsewhere after the sale."])
P([427], "Coop", [], "Guest at the election-eve party who 'likes to yap', joining Tom and Shiv on the Phoenix news.",
  ["I called the Phoenix attack 'scary shit'.", "A Democrat leaves early partly because of me.",
   "I 'like to yap'."])
P([428, 431], "Pam Thompson", ["Pam"], "ATN producer running the election-night floor with Tom.",
  ["Shiv tells Tom to call me about the 'misinformation plot' chyron.",
   "I tracked down the woman who voted 40 times.",
   "I run ATN's floor with Tom on election night."])
P([432, 452], "Darwin Perry", ["Darwin", "Dar", "Decision Desk Darwin"],
  "Head of ATN's decision desk, pressured into calling Wisconsin on election night.",
  ["I get wasabi in my eyes.",
   "Tom complained that a big graphic of me diminished his own role.",
   "I said 'We do know' about the burnt ballots."])
P([436], "Samson", [], "Greg's own assistant, blamed for ordering bodega sushi on election night.",
  ["Tom says 'not' me.", "I ordered food 'for folks'.", "I'm Greg's Greg."])
P([437], "Dave", [], "ATN control-room staffer who loses his touchscreen on election night.", id="p-dave-atn",
  clues=["I'm told 'Don't lose it tonight.'", "I'm told we're five out from calling Wisconsin.",
         "'Where is my touchscreen? Find me a desk.'"])
P([438], "Peter Sampino", ["Sampino"], "ATN anchor who calls the states, and finally the election, on election night.",
  ["I announce Kentucky and Indiana at 7 p.m.", "I say 'there goes the blue wall'.",
   "I declare Arizona and the presidency on ATN."])
P([439], "Tracy Levings", ["Levings"], "ATN co-anchor on election night.",
  ["I call Vermont: 'no big surprises there'.", "I suggest harassing the decision desk over Arizona.",
   "I co-anchor ATN's election night beside Sampino."])
P([440], "Craig Hamilton", ["Hamilton"], "ATN's on-air analyst on election night.",
  ["I predict 'a dog fight'.", "I call the tie 'A dead heat'.", "I list the five swing states on ATN."])
P([442], "Lydia", [], "ATN graphics staffer told to get the 'Mencken wins' graphic up.",
  ["I receive the final order of the night.", "I work the graphics.", "I'm told 'Get me Mencken wins.'"])
P([444], "Lyle", [], "Canadian politician brought down by Logan's one-fax send, as Roman tells it.",
  ["I was taken out by a fax.", "Roman cites me as proof Logan did whatever he wanted.",
   "The fax that finished me had two words, the second my name."])
P([456], "Kenton", [], "Mencken aide who is to receive the names being 'harvested' for the new administration.")
P([461], "Klein", [], "Named by Kendall as another candidate Matsson is interviewing for US CEO.")
P([472], "Diane Liu", ["Diane", "Liu"], "Waystar director who votes yes to the GoJo sale at the final board meeting.",
  ["Shiv counted me by my surname.", "I said one word when Frank called my name.",
   "I voted yes to the sale right after Sonya."])
P([473], "Sonya Adeyemi", ["Sonya", "Adeyemi"], "Waystar director counted by both camps, a Kendall 'maybe' who votes yes to the GoJo sale.",
  ["Both sides counted me.", "Kendall thought 'maybe' I'd be with him.",
   "I was the first director to vote yes after Frank."])
P([465], "Jonathan", [], "Friend from Monaco co-pitching a care-home scheme at dinner at Caroline's house.")

missing = [i for i in range(len(RAW)) if i not in USED]
assert not missing, missing
OUT.sort(key=lambda r: (r["eps"][0], r.pop("_first")))
ids = [r["id"] for r in OUT]
assert len(ids) == len(set(ids)), [x for x in ids if ids.count(x) > 1]
json.dump(OUT, open(f"{ROOT}/content/series/people.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
open(sys.argv[2], "w").write(json.dumps(DROP, indent=1)) if len(sys.argv) > 2 else None
print(len(OUT), "records;", len(DROP), "dropped raw entries")
