// Familiar words that are awkward to guess, added to answers.js. Our own picks: nothing obscure, no plurals, nothing crude.
// Run "node make_words.js" after a change. Words not in ../guesses.js are skipped and printed.
module.exports = `
abbey abyss acorn affix agony aglow algae alibi alley allay allow amass amaze amiss annex aorta aptly aroma askew atoll axiom
bagel banjo baton bayou befit belly berry bezel bingo bossy bowel boxer buggy bulky bully bumpy bunny burly bushy buyer
cacao cacti caddy chaff champ chewy chili chuck chunk cocky cocoa comfy comic conch coral comma cozy crazy cubic cuddy curly curry cynic
daddy daffy daily daisy decay decoy deity derby diary dingy dirty ditto dizzy dodgy dogma dolly dopey dowdy droll dryly duchy dummy dusky dusty dwarf dwell
eerie eject elbow elegy elude embed ember emcee enjoy ennui epoxy equip essay ethic evict evoke excel exile expel
fable faint fancy ferry fever fiery fifty filly filmy fizzy fjord flaky fluff foamy foggy folly foray forgo foyer fuzzy funky funny furry fussy
gamma gauge gaudy gawky gecko geeky giddy gizmo glyph gnome golly goofy gooey guppy gully gummy gusto gusty
haiku handy happy hardy harpy hasty haven hazel hefty hippo hobby holly howdy huffy human humid humor husky hutch hydra hyena hyper
icily idiom igloo impel inbox inept infer ivory
jaunt jazzy jelly jerky jetty jiffy jimmy joker jolly judge juice juicy jumbo jumpy
kabob kayak kazoo kebab khaki kiosk kitty knack knave kneel knoll koala krill
lanky lasso leafy leaky leapt leery lefty lemur libel lilac llama lobby lofty loopy lorry lucid lucky lumpy lurch lymph lyric
macaw madam madly magma maize mamma mango mangy manly maxim merry messy midst mimic missy mocha moldy mommy moody mossy motto mourn mucky mucus muddy mummy murky mushy musky musty
nanny nasty natty needy nerdy nervy ninja nippy noisy nutty nylon nymph
oaken oasis occur octet offal onset ought outdo ovary oxide ozone
paddy patio patsy patty penny peony perky pesky petty phony picky piggy pinky pixel pixie pizza plaza poker poppy porch potty pouty privy proxy pudgy puffy pulpy puppy
quack quail quaff quake quasi queen query queue quill quirk quota
rainy rally ranch razor rebel relax remix reply retry rhino rhyme rigid rocky roomy rowdy rugby ruddy runny rusty
saggy salsa salty samba sappy sassy sauna savvy scoff seedy shady shiny shrub shrug sigma silky silly sixth sixty skulk skull sleek slyly smoky soapy soggy sorry squad squat squid staff stiff stuff sunny swamp swoop syrup
tabby tacky taffy tally tango tangy tawny teddy tepid testy thigh thumb thump tibia timid tipsy topaz topic totem toxic toxin truly tummy tunic tutor tweak twang twixt
udder ulcer umbra uncut undue unfit unify unzip usher usurp utter
valve vapid venom verve vigil vigor villa vinyl viola viper visor vivid vixen vogue voila vouch vying
wacky waltz waxen weary wedge weedy weigh weird whack whiff whiny whoop widow width wimpy windy wispy witty woody wooly woozy wordy wound wryly
yacht yucky yummy zebra zesty zippy zonal
`.trim().split(/\s+/).filter(w => w.length === 5);
