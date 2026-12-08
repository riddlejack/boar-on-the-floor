#!/usr/bin/env python3
"""Bad Coverage, final set -> content/series/poorly.json and poorly_characters.json.

The owner's standard, from two rounds of his notes (2026-12-01):
  1. Nose test. No word in the line may identify the person or the episode on its own. No unique
     professions or roles ("therapist"), no signature objects ("clutch"), gender only when harmless.
  2. Not a paraphrase. The line must not be what happened with synonyms swapped in. It needs a
     real move: a derived mechanism ("yeast productivity"), a sideways name for the person, the
     wrong genre, a bystander's or object's point of view, a consequence.
  3. Funny as a bare phrase, and literally defensible after the reveal.
  His own models: "Man fears underestimating yeast productivity", "Yogurt Man has horrible marine
  accident". Fewer and better beats more.

Each entry: (episode, line, level, hint, why). `why` may be "@<draft id>" to reuse the explanation
from the literal first drafts in content/drafts/; `hint` (shown after a wrong guess) may be "@" to
reuse that draft's literal wording. Level: 1 famous scene, 2 plot point, 3 throwaway moment."""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = lambda *p: os.path.join(ROOT, "content", *p)

EP = [
 ("s01e01", "A children's favourite weeps something chunkier than tears.", 1,
  "A theme-park employee is sick inside his mascot costume in front of the children.",
  "Greg, working a Waystar park inside the Doderick dog costume, throws up 'out of Doderick's eyeholes'."),
 ("s01e01", "A child misses a jackpot and is handed one jigsaw piece of it.", 1, "@", "@s01e01-x03"),
 ("s01e02", "A new boss is congratulated, then shown the bar tab.", 1,
  "With his father in a coma, a son is put in charge and then told about a secret three-billion-dollar debt.",
  "Kendall has barely been made acting chief executive when Gerri tells him about the family holding company's secret three-billion-dollar loan, secured against the share price."),
 ("s01e03", "Lunch is carried in bags meant for its final form.", 2,
  "A new hire carries the free office food around in dog-waste bags.",
  "Greg, new at Waystar, takes the free office food home in dog-poop bags he brought with him. 'It's not like they pre-poop them.'"),
 ("s01e04", "An office carpet learns who is still in charge.", 1,
  "A chairman recovering from a stroke urinates on the floor of his son's office after a meeting.",
  "Back at work after his stroke, Logan sits in on Kendall's meeting with an investor, then urinates on the floor of Kendall's office."),
 ("s01e04", "A medical history is revised downward, at a podium.", 2, "@", "@s01e04-x02"),
 ("s01e05", "A memory test is failed, and the examiner is punished.", 1,
  "During a Thanksgiving memory game a grandfather slips up, and turns on the grandson who points it out.",
  "Playing 'I went to market' at Thanksgiving, Logan forgets an item. Iverson tells him 'You lost, Grandpa', and Logan lashes out at him."),
 ("s01e05", "A couple splits over a turkey. Not the one on the table.", 3, "@", "@s01e05-x03"),
 ("s01e06", "A coup fails because of somebody else's emergency.", 1,
  "A son stuck across town has to lead a vote of no confidence against his father over the speakerphone.",
  "A security lockdown around the Stock Exchange grounds Kendall's helicopter and strands him on the road, so he has to move his vote of no confidence against Logan by phone. It fails."),
 ("s01e06", "Diners go into hiding to eat the evidence.", 2,
  "Two colleagues eat a protected songbird whole with napkins over their heads.",
  "Tom takes Greg to eat ortolan, an illegal songbird swallowed whole with a napkin over the head. Tom: the covering may be 'to mask the shame'."),
 ("s01e07", "Fan mail arrives by hand, in liquid form.", 2,
  "A man who says he admires a media owner's work throws a bag of urine at him.",
  "On the pavement outside the office, a man tells Logan he is a big fan of his work and throws a bag of urine at him."),
 ("s01e07", "A passing heir is asked to file a tech-support complaint, very high up.", 3,
  "After a night smoking meth with strangers, a billionaire's son is asked to pass on a complaint about software updates.",
  "As Kendall leaves the meth house in New Mexico, one of his hosts asks him to tell Bill Gates that his computer is broken from all the updates."),
 ("s01e08", "Jet lag is acquired without leaving town.", 3,
  "A guest prepares for a bachelor party abroad by living on its time zone; the party is in New York.",
  "Connor: 'I've been living on central European time for 48 hours to ease the transition.' Tom's 'Prague' bachelor party happens in a warehouse in New York."),
 ("s01e08", "A kennel's menu is disputed decades later.", 2, "@", "@s01e08-x01"),
 ("s01e09", "The no-photography policy is enforced by a raptor.", 3, "@", "@s01e09-x01"),
 ("s01e10", "The bride's brother arranges a fireworks display, on another continent.", 2,
  "A brother's gift to the bride was a live stream of a satellite launch; the rocket blows up on the pad.",
  "Roman had the satellite launch in Japan hurried forward so it could be streamed at Shiv's wedding as his present. It explodes on the pad."),
 ("s01e10", "The father of the bride is embraced, with financing.", 1,
  "A son delivers a hostile takeover letter to his father during his sister's wedding.",
  "At Shiv's wedding, Kendall hands Logan the hostile offer in person. 'Is this a fuckin' bear hug?' 'That's right.' A bear hug is the takeover term for an offer too generous to refuse."),
 ("s02e01", "A smell is valued at two-thirds of a construction invoice.", 2, "@", "@s02e01-x01"),
 ("s02e02", "Collective bargaining ends in collective dismissal.", 1, "@", "@s02e02-x03"),
 ("s02e02", "A free flat arrives pre-loved.", 3, "@", "@s02e02-x02"),
 ("s02e03", "Cannibalism is encouraged at a company retreat.", 1,
  "At a hunting lodge, three executives are made to crawl and oink for sausages to prove they are not the leak.",
  "Boar on the floor. Logan makes Tom, Greg and Karl get down as pigs and fight over sausages. Pork, eaten by boars."),
 ("s02e03", "A book's source goes permanently off the record.", 2,
  "The person who really spoke to an unauthorised biographer was in a hospice and died that night.",
  "@s02e03-x01"),
 ("s02e04", "An employee is urged to stay hydrated, from across the room.", 1,
  "After a gunshot at the office, a boss throws bottled water at his assistant for requesting a transfer.",
  "Shut in a second-rate safe room during the shooting scare, Greg asks Tom for a transfer. Tom pelts him with water bottles."),
 ("s02e04", "A tribute to the departed survives fact-checking.", 2, "@", "@s02e04-x01"),
 ("s02e05", "Two people in recovery relapse into aviation.", 3, "@", "@s02e05-x01"),
 ("s02e06", "Slogan withdrawn for being accurate.", 2, "@", "@s02e06-x01"),
 ("s02e06", "An awards night is preceded by a dental emergency.", 1,
  "At a mountain conference a father backhands his son and loosens a tooth.",
  "At Argestes, before the conference's awards, Logan lashes out and hits Roman in the mouth. Roman, afterwards: 'It's just a tooth.'"),
 ("s02e07", "A haircut is booked for the company.", 3,
  "A lonely young man gets a haircut only so that someone will touch his head.",
  "After his interview with the cruises investigators, Greg got a haircut he did not need: he 'just wanted someone to touch my head'. Company, as in companionship."),
 ("s02e07", "A mother wins custody of her grown children for one day a year.", 2,
  "A divorced mother gives up a claim on a beach house in exchange for her adult children at Christmas.",
  "Caroline's price for her vote: Logan can keep the summer palace if she gets the children every Christmas. He takes the deal, and so, with no great enthusiasm, does she."),
 ("s02e08", "An anniversary present is bought from the wrong half of Edinburgh.", 1, "@", "@s02e08-x01"),
 ("s02e08", "A living man is eulogised over a backing track.", 1,
  "A son raps a tribute to his father at a gala marking his fifty years in business.",
  "At the Dundee dinner for Logan's fifty years, Kendall performs 'L to the OG' and shouts 'Make some noise!' at the tables."),
 ("s02e08", "Audience participation, of the dermatological kind.", 3, "@", "@s02e08-x02"),
 ("s02e09", "An egg dish enters the congressional record.", 1, "@", "@s02e09-x01"),
 ("s02e09", "Fundraising continues despite a change in hotel management.", 2,
  "Executives on a fundraising trip are taken hostage in their hotel and carry on pitching.",
  "Roman, Karl and their banker are held at gunpoint when armed men take over their hotel in Turkey. Roman pitches the sovereign-wealth money anyway."),
 ("s02e10", "A mutiny is mostly poultry.", 2, "@", "@s02e10-x01"),
 ("s03e01", "A getaway is planned, and the Vatican makes the shortlist.", 2, "@", "@s03e01-x01"),
 ("s03e01", "A dutiful son underwrites his mother's apocalypse, smoothies included.", 3, "@", "@s03e01-x03"),
 ("s03e02", "A conspiracy is broken up by pastry.", 1, "@", "@s03e02-x02"),
 ("s03e02", "A gift arrives with an implied warning about Greeks.", 2, "@", "@s03e02-x01"),
 ("s03e03", "A dead rock star heckles a speech.", 1,
  "A brother has a Nirvana song blasted through speakers during his sister's address to staff.",
  "While Shiv addresses the company about the cruises scandal, Kendall has Nirvana's 'Rape Me' played through speakers hidden in the room."),
 ("s03e04", "A walker's pulse becomes material information.", 1, "@", "@s03e04-x04"),
 ("s03e04", "A mentor proposes, with a history lesson and a surgical clause.", 2,
  "A boss tells his protégé the story of an emperor who castrated a slave boy and married him.",
  "Tom, facing prison, tells Greg about Nero and Sporus: Nero pushed his wife down the stairs, had Sporus castrated and married him. 'I'd castrate you and marry you in a heartbeat.'"),
 ("s03e05", "Billion-dollar negotiations are hijacked by bacteria.", 1,
  "A deal stalls because the old man who must approve it has an infection and is seeing things.",
  "During the shareholder meeting Logan is addled by a urinary tract infection, sees a dead cat under his chair and cannot be relied on, while the settlement with Sandy and Stewy waits on him."),
 ("s03e05", "Legal action is prepared against the whales.", 2, "@", "@s03e05-x03"),
 ("s03e06", "A breakfast is eaten for practice.", 3, "@", "@s03e06-x02"),
 ("s03e07", "Guests arrive at a party by being born.", 1,
  "A fortieth birthday party is entered through a replica of the host's mother's birth canal.",
  "The entrance to Kendall's fortieth is a walk-through birth canal. Roman at the doorway: '…into my mom's vagina now?'"),
 ("s03e07", "A 'no siblings allowed' rule is enforced by actual bouncers.", 2,
  "At his own birthday party, a host has his brother and sister turned away from the VIP room.",
  "Kendall's party has his childhood treehouse as a VIP room. He tells the door 'Don't let these two in', meaning Roman and Shiv."),
 ("s03e08", "A child is asked to check a meal for poison.", 2,
  "At dinner with his estranged son, a grandfather has his grandson taste the food first.",
  "At dinner with Kendall in Tuscany, Logan calls Iverson over and has him try the food first: 'There you go, try it.'"),
 ("s03e08", "A photo intended for legal is escalated to the CEO.", 1,
  "A son sends his father an explicit photo meant for a colleague.",
  "Roman means to send Gerri, the general counsel, a picture of himself. It goes to Logan."),
 ("s03e09", "Man finally learns why the bar service at his sister's wedding was so slow.", 1,
  "A brother confesses to his siblings that he was in the car when a waiter died at their sister's wedding.",
  "@s03e09-x01"),
 ("s03e09", "Two heirs treat their father's smoothie as a hostile bid.", 2, "@", "@s03e09-x02"),
 ("s04e01", "Man's best friend turns out to be on the payroll.", 2,
  "On his birthday a billionaire slips out to a diner and tells his bodyguard he is his best pal.",
  "Logan leaves his own party for a diner with Colin: 'You're my pal.' 'You're my best pal.'"),
 ("s04e01", "Half a billion dollars is lost to rounding.", 1, "@", "@s04e01-x02"),
 ("s04e02", "A phone develops an interest in fishkeeping.", 3, "@", "@s04e02-x01"),
 ("s04e02", "A father finally apologises, for cancelling a lift.", 1, "@", "@s04e02-x02"),
 ("s04e03", "Three callers take turns not being answered.", 1,
  "Three siblings say goodbye in turn to their dying father through a phone held to his ear.",
  "With Logan collapsed on the plane, Tom holds the phone 'by his ear' so Roman, Kendall and Shiv can each speak to him. Nobody knows whether he hears."),
 ("s04e03", "A wedding cake is demoted from food to furniture.", 3, "@", "@s04e03-x01"),
 ("s04e04", "A succession hinges on the altitude of a pencil line.", 1,
  "A document names an heir, with a pencil mark that is either an underline or a crossing-out.",
  "A paper from Logan's safe names Kendall as successor, with a pencil line through or under the name. 'Underlined or crossed out?'"),
 ("s04e04", "A wake doubles as an open house.", 2, "@", "@s04e04-x01"),
 ("s04e05", "A workplace complaint is measured in litres.", 1,
  "A tech founder admits he kept sending his own frozen blood to an employee he used to date.",
  "Matsson, about his head of comms: 'I sent her some of my blood.' 'A half-a-liter frozen blood brick.' More than once."),
 ("s04e05", "A corpse's outfit takes someone off the campaign trail.", 3, "@", "@s04e05-x03"),
 ("s04e06", "A dead man raises his earnings forecast.", 2, "@", "@s04e06-x02"),
 ("s04e06", "A reconciliation leaves teeth marks.", 1,
  "A separated couple settle who has hurt whom more by biting each other's arms at a reception.",
  "@s04e06-x01"),
 ("s04e07", "A party present casts its recipient as the villain of a fable.", 1,
  "A husband gives his estranged wife a scorpion encased in glass.",
  "Tom gives Shiv a scorpion in a paperweight. 'Who's the scorpion?' 'You, I guess.' The fable is the scorpion and the frog."),
 ("s04e07", "One percent of the vote priced at an embassy.", 2, "@", "@s04e07-x01"),
 ("s04e08", "First aid is administered in lemon flavour.", 1, "@", "@s04e08-x01"),
 ("s04e08", "A country waits while a childhood dinner is relitigated.", 3, "@", "@s04e08-x02"),
 ("s04e09", "A eulogy is abandoned in favour of a rescue attempt.", 1,
  "A son breaks down while giving his father's eulogy and asks if he can be taken out of the coffin.",
  "At Logan's funeral Roman falls apart at the lectern: 'Is he in there?' … 'Can we get him out?' Kendall speaks instead."),
 ("s04e09", "Final resting place: pre-owned.", 2, "@", "@s04e09-x01"),
 ("s04e10", "Coronation involves a blender.", 1,
  "Two siblings blend a foul smoothie for their brother to mark choosing him as chief executive.",
  "In their mother's kitchen in Barbados, Shiv and Roman anoint Kendall with 'a meal fit for a king', blended from whatever is in her fridge."),
 ("s04e10", "The winning candidate is chosen for absorbency.", 1,
  "A buyer explains to his chosen chief executive that what he needs is someone to soak up the pain.",
  "Matsson to Tom over dinner: 'I need a pain sponge.' Tom gets the job."),
 ("s04e10", "The estate's tie-break rules follow a first round with one entrant.", 2, "@", "@s04e10-x01"),
]

# (name as in the literal drafts, line, level, hint or "@", why or "@")
CH = [
 ("Tom Wambsgans", "An infielder's namesake eventually takes out three at once.", 1,
  "Shares his surname with the only man to turn an unassisted triple play in a World Series.",
  "Bill Wambsganss turned the only unassisted triple play in World Series history, in 1920. Tom Wambsgans finishes the series having beaten all three siblings to the chair."),
 ("Kendall Roy", "Has a complicated relationship with water.", 1,
  "A car in a lake, a pool float in Tuscany, the sea off California, and a bench by the river.",
  "The car in the water at Shiv's wedding; face down on a pool float in Tuscany; floating in the sea in the last season; the final shot, staring at the water in Battery Park."),
 ("Logan Roy", "Holds medals from wars he never attended.", 1, "@", "@"),
 ("Greg Hirsch", "A career built on duplicate paperwork.", 1,
  "Told to destroy the cruises documents, he keeps copies, and trades on them for years.",
  "Sent to shred the cruises files in season one, Greg keeps copies. They buy him Kendall's ear, a Senate seat at the witness table and his standing with Tom."),
 ("Gerri Kellman", "Godmother to one heir, correspondent of another.", 1,
  "Shiv's godmother, and the unwilling recipient of Roman's photographs.",
  "Gerri is Shiv's godmother, and the person Roman keeps sending pictures of himself."),
 ("Karl Muller", "No man is an island, but this one is buying half of one.", 2, "@", "@"),
 ("Hugo Baker", "The only Boss in the building who isn't one.", 2,
  "Shares a first name with a fashion house; takes orders from everybody.",
  "Hugo, as in Hugo Boss. Waystar's communications man is at everyone's disposal, most abjectly Kendall's in the finale."),
 ("Frank Vernon", "Turns down the chair by casting himself as an extra in a poem.", 2,
  "Offered the chairmanship the day after being fired, he declines by quoting T. S. Eliot.",
  "With Logan in hospital, Frank is offered the chair and declines with Prufrock: not Prince Hamlet, 'an attendant lord'."),
 ("Stewy Hosseini", "Touts for fares among billionaires.", 2,
  "@",
  "@"),
 ("Kerry Castellabate", "Held back, a focus group finds, by the arms.", 2, "@", "@"),
 ("Lukas Matsson", "Sleeps on the floor pending further research.", 2, "@", "@"),
 ("Ewan Roy", "Once audited a sibling's birdwatching.", 2, "@", "@"),
 ("Rhea Jarrell", "Named for a flightless bird; the tenure never gets off the ground.", 2, "@", "@"),
 ("Caroline Collingwood", "Is revolted by one part of the human face.", 2, "@", "@"),
 ("Jeryd Mencken", "A victory message that could be mistaken for sexting.", 2,
  "@",
  "@"),
 ("Karolina Novotney", "Starts the announcement before the event has finished.", 2, "@", "@"),
 ("Jess Jordan", "Duties include a rabbit's hydration.", 2, "@", "@"),
 ("Lawrence Yee", "Calls his buyers bloated dinosaurs, then is eaten by one.", 2,
  "@",
  "@"),
 ("Mondale", "Named for a vice president; loyal to half the ticket.", 3, "@", "@"),
 ("Andrew Dodds", "The severance outlasts the employee.", 3, "@", "@"),
 ("Jonah", "Loses a bet and becomes an ottoman.", 3,
  "@",
  "@"),
 ("Mark Ravenhead", "His reading of a notorious book is revised from 'a couple of times' to 'skimmed'.", 3,
  "@",
  "@"),
 ("Sandi Furness", "Speaks for her father, literally.", 3,
  "@",
  "@"),
 ("Peter Munion", "His cheese is off-limits; his rejected crusts are what's for dinner.", 3,
  "@",
  "At Caroline's in the finale, Peter's cheese is not to be touched, and the frozen ends of the loaf he will not eat are served to her children: 'Peter doesn't like the knobbies, so I freeze them.'"),
 ("Comfry Pellits", "Asked to arrange a departure by jetpack.", 3, "@", "@"),
]

def main():
    lit = {r["id"]: r for r in json.load(open(D("drafts", "poorly_literal.json"), encoding="utf-8"))}
    out, n = [], {}
    for ep, text, lvl, hint, why in EP:
        ref = lit[why[1:]] if why.startswith("@") else None
        if ref is not None:
            assert ref["ep"] == ep, (ep, why)
        n[ep] = n.get(ep, 0) + 1
        out.append({"k": "poorly", "id": f"{ep}-z{n[ep]:02d}", "ep": ep, "text": text,
                    "why": ref["why"] if ref else why, "level": lvl,
                    "hint": ref["text"] if hint == "@" else hint})
    json.dump(out, open(D("series", "poorly.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    all_eps = [f"s{s:02d}e{e:02d}" for s, k in ((1, 10), (2, 10), (3, 9), (4, 10)) for e in range(1, k + 1)]
    print(len(out), "episode lines; episodes without one:", [e for e in all_eps if e not in n] or "none",
          "; avg words", round(sum(len(r["text"].split()) for r in out) / len(out), 1))

    chars = {r["who"]["a"]: r for r in json.load(open(D("drafts", "poorly_characters_literal.json"), encoding="utf-8"))}
    cout = []
    for name, text, lvl, hint, why in CH:
        key = name if name in chars else next((k for k in chars if k.split()[0] == name.split()[0]), None)
        if key is None:
            raise SystemExit(f"no literal draft for {name}: have {sorted(chars)}")
        r = chars[key]
        cout.append({"k": "poorly", "id": r["id"], "who": r["who"], "text": text,
                     "why": r["why"] if why == "@" else why, "level": lvl,
                     "hint": r["text"] if hint == "@" else hint})
    json.dump(cout, open(D("series", "poorly_characters.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(cout), "character lines")

if __name__ == "__main__":
    main()
