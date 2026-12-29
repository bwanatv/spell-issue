// Made by sim/make_words.js, do not edit: change sim/answers.js or sim/tricky.js and run it again.
// The words the game can pick, sorted by how hard the computer players find them.
const WORDS = {
easy: `
about abyss acorn actor admit adopt adult agent agree ahead alarm album alert alien alone along amass amiss
amuse angel angry aorta apron aptly argue arise armor aroma aside asset atoll attic audio avoid basic basil
baton bayou beard befit began begin bingo birth blast blend bless blind blues blunt blush board bonus boost
brisk broad brush build burst cabin cacti canoe cargo cause cedar chair chase chess chest chief choir chord
chose chunk cigar claim class clean clear clerk climb close cloth cloud color comet could count court crash
crest crisp cross crumb crush crust curve cycle cynic dairy daisy dance dealt decay decoy deity delay delta
dense depth diary dirty disco ditto dogma donor donut dopey doubt dress drift drums duchy dwell early earth
easel elbow elude empty entry error essay ethic faith false field fiery first flesh float flour fluid flute
focus fraud fresh front frost fruit gecko ghost giant glass glory glyph gnome grasp great grind groan guard
guess guest gusto habit haiku heart hello hippo honor horse hotel human humid humor hydra hyena ideal igloo
image impel inept input irony issue ivory knife knoll labor large lasso laugh learn lemon lemur lilac lodge
logic lucid lunar lurch lymph lyric marsh media melon merit metal micro midst minor minus mixed mocha
model moldy month motor mourn mucus music noble noise noisy nurse nylon nymph oasis occur ocean octet onset
opera orbit organ ought outdo panel party patio pause pearl peony perch pesky photo piano piece pilot pinch
plain plant pluck point polar porch press print proud pulse purse quota radar radio rainy raise ranch range
rapid ratio reach react ready realm rhino rhyme ridge rifle rigid rinse risky roast robin robot rodeo route
royal saint salad salon salty sauce sauna scent scout scrap screw seven shiny shirt short shrug siege sigma
silky siren slice slope smile smoky snack snail sneak soapy solar solid solve sound south sport stair strip
study style sugar suite super surge sword syrup taken tango teach tempo tenth tepid thank thief third thorn
those three throw thumb thump tibia timid tipsy title today token torch trail trash trend trial troop truly
trunk trust truth tulip tunic twang ultra umbra uncle uncut unify unite until upset urban usual usurp valid
vinyl virus visit visor vogue voila waist weigh weird wispy woman world write wrote yacht yeast yield young
`.trim().split(/\s+/),
tricky: `
abbey adapt again aglow agony algae alibi alike allay alley alter amber anger apart apply arena arrow askew
award awful axiom bacon badge bagel beast being below blank blink block blood blown boast booth bossy brain
brand brass bread break breed brief bring broke brook built burly buyer camel carve chain chalk champ charm
chart cheap cheat cheer chewy child chime chuck clamp clash clown coach coast cobra coral crane crawl cream
creek crime crowd cubic curly daily derby digit dingy dough draft drain drank drawn dream drink droll dryly
dusky dwarf elect elegy elite embed emcee enemy ennui enter epoxy equip event evict exist extra faint fancy
feast fence fetch filmy final flaky flash fleet flick flood floor foamy foray force forge forum fried gaudy
gauge given gizmo gleam globe gloom grain grand grant graph grass green greet grief group growl guide hardy
harpy harsh hasty haunt haven heavy hefty honey house hyper icily idiom index joint jumbo karma kayak kebab
khaki kiosk kneel koala label lanky laser leapt least leery lefty libel limit lofty loose loyal lucky lunch
macaw magic maize mango mangy manly maple march maybe mayor medal mercy merge messy meter money mossy motto
mount mouse movie murky nasty nerdy nerve north novel nutty oaken often olive onion order other ovary owner
oxide paint panda panic pasta patsy peace peach pedal phone phony picky pinky pixel pixie place plane plate
pouty price privy pudgy pulpy pupil quail quasi queen quiet quirk raven rebel relax remix reply retry rival
rocky rough round rugby ruler rural rusty sadly salsa samba sandy scale scene score seedy sense serve shady
sheet shelf shift shine shock shore shout shown shrub sight silly sixth sixty skirt skulk skull slate sleek
sleep slide small smart smash smoke snake space speak spear speed spend spice spicy spine spoke spoon spray
squad squat squid stain stand steal steam steel steer stick sting stock stone stool storm story strap straw
stump swamp sweat swift table tangy tawny theme there thick thigh thing think tiger timer toast topic totem
touch tough towel toxin trace track trade train treat tribe trick truck tutor tweak twice twist ulcer under
undue unfit union usher value vapid venom venue verse video vigil vigor villa viola vital voice wagon waltz
whack whale wheat wheel where whiny white whole whoop width windy wordy worth would wrist wrong youth zebra
`.trim().split(/\s+/),
hard: `
above affix after alive allow amaze angle ankle annex apple awake aware baker banjo batch beach belly bench
berry bezel black blade blame blaze bloom bluff bound bowel boxer brake brave brick bride broom brown buddy
buggy bulky bully bumpy bunch bunny bushy cable cacao caddy candy carry catch chaff check cheek chili chill
cider click cliff clock cocky cocoa comfy comic comma conch couch cough cover crack craft crazy crown cuddy
curry daddy daffy diner ditch diver dizzy dodge dodgy dolly dowdy drama dried drill drive drown dummy dusty
eager eagle eerie eight eject elder ember enjoy equal every evoke exact excel exile expel fable fault ferry
fever fiber fifth fifty fight filly fizzy fjord flame flock fluff foggy folly forgo forth forty found foyer
frame frown fudge funky funny furry fussy fuzzy gamma gawky geeky giddy glove going golly gooey goofy grace
grade grape gravy greed grill grove grown gully gummy guppy gusty handy happy hazel hedge hobby holly hound
howdy huffy hurry husky hutch infer inner jaunt jazzy jelly jerky jetty jewel jiffy jimmy joker jolly judge
juice juicy jumpy kabob kazoo kitty knack knave knock known krill later layer leafy leaky leave level lever
light linen liver llama lobby local loopy lorry lover lower lumpy madam madly magma major maker mamma marry
match maxim merry might mimic miner missy mommy moody moose moral mouth mucky muddy mummy mushy musky musty
nanny natty needy nervy never night ninja nippy offal offer otter outer ozone paddy paper paste patch patty
penny perky petty piggy pitch pizza plaza poker poppy potty pouch pound power pride prime prize proof prove
proxy puffy punch puppy quack quaff quake query quest queue quick quill quilt quite quote rally razor rider
right river roomy rowdy ruddy runny saggy sappy sassy savvy scare scarf scoff scoop shade shake shape share
shark sharp sheep shell skate skill slyly smell soggy sorry spare spark spell spike spill stack staff stage
stake stare start state steak steep stiff still stove stuff sunny swarm sweep sweet swing swoop tabby tacky
taffy tally taste teddy testy tight tooth topaz total tower toxic tummy twixt udder unzip upper utter valve
vault verve viper vivid vixen vocal vouch vying wacky waste watch water waxen weary wedge weedy which whiff
while widow wimpy witch witty woody wooly woozy worry wound wryly yucky yummy zesty zippy zonal
`.trim().split(/\s+/),
};
if (typeof module !== "undefined") module.exports = WORDS;
