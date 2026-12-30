import type { RecipeDetails } from '@/core/types';

// Written for this app on 29 December 2026, in our own words: ordinary home
// cooking, not taken from any book or website. Prep and cook together come to
// the time each dish has in `recipes.ts`. Nobody has cooked them from this text.

/** "quantity | name", or just a name. A line ending in a colon is a heading. */
const recipe = (serves: number, prepMinutes: number, cookMinutes: number, ingredients: string[], method: string[]): RecipeDetails => ({
  kind: 'recipe',
  serves,
  prepMinutes,
  cookMinutes,
  ingredients: ingredients.map((line) => {
    const [quantity, name] = line.split(' | ');
    return name ? { quantity, name } : { name: quantity };
  }),
  method,
});

export const recipeDetails: Record<string, RecipeDetails> = {
  'french-onion-soup': recipe(4, 15, 75, [
    '1 kg | onions, halved and thinly sliced', '50 g | butter', '1 tbsp | olive oil', '1 tsp | sugar', '1 tbsp | plain flour',
    '200 ml | dry white wine', '1.2 litres | beef stock', '3 sprigs | thyme', '8 slices | baguette', '150 g | Gruyère, grated',
    'salt and black pepper',
  ], [
    'Melt the butter with the oil in a heavy pan over a low heat. Add the onions, the sugar and a good pinch of salt.',
    'Cook gently for 45 minutes, stirring now and then, until the onions are soft and a deep golden brown. Do not hurry them: this is where the flavour comes from.',
    'Stir in the flour and cook for 1 minute. Pour in the wine and let it bubble until almost gone.',
    'Add the stock and thyme, then simmer for 20 minutes. Take out the thyme and season to taste.',
    'Heat the grill. Toast the baguette slices on both sides.',
    'Ladle the soup into heatproof bowls, float the toast on top and cover with the Gruyère. Grill for 3 minutes until bubbling, and warn everybody that the bowls are hot.',
  ]),
  'salt-and-pepper-squid': recipe(4, 20, 10, [
    '500 g | cleaned squid, tubes and tentacles', '75 g | cornflour', '50 g | plain flour', '2 tsp | black peppercorns',
    '1 tsp | Sichuan peppercorns', '2 tsp | flaky sea salt', '500 ml | sunflower oil, for frying', '1 | red chilli, thinly sliced',
    '3 cloves | garlic, thinly sliced', '4 | spring onions, sliced', '1 | lime, cut into wedges',
  ], [
    'Open out the squid tubes, score the inside in a criss-cross and cut into bite-sized pieces. Pat everything very dry with kitchen paper.',
    'Toast both peppercorns in a dry pan for 1 minute, then crush with the salt. Mix half of it with the two flours.',
    'Heat the oil in a deep pan, no more than a third full, until a cube of bread browns in 30 seconds. Stay with it from here.',
    'Toss the squid in the flour and shake off the extra. Fry in three batches for 2 minutes each, until crisp and pale gold, and drain on kitchen paper.',
    'Fry the chilli, garlic and spring onions in a spoonful of oil for 30 seconds. Toss with the squid and the rest of the salt and pepper, and serve with the lime.',
  ]),
  'whipped-feta': recipe(4, 10, 5, [
    '200 g | feta', '150 g | Greek yoghurt', '1 tbsp | olive oil', '1/2 | lemon, zest only', '3 tbsp | clear honey',
    '1/2 tsp | chilli flakes', '1 tsp | cider vinegar', '30 g | pistachios, roughly chopped', '4 | flatbreads',
  ], [
    'Crumble the feta into a food processor with the yoghurt, oil and lemon zest. Whizz for 2 minutes, scraping down the sides once, until smooth and light.',
    'Warm the honey with the chilli flakes in a small pan for 2 minutes. Do not let it boil. Take it off the heat and stir in the vinegar.',
    'Toast the flatbreads and tear them up.',
    'Spread the feta over a plate, making a few dips with the back of a spoon. Pour over the honey, scatter with the pistachios and eat with the warm bread.',
  ]),
  'leek-and-potato-soup': recipe(4, 15, 25, [
    '30 g | butter', '3 | leeks, trimmed and sliced', '1 | onion, chopped', '400 g | floury potatoes, peeled and diced',
    '1 litre | vegetable stock', '1 | bay leaf', '100 ml | double cream', '1 small bunch | chives, snipped', 'salt and white pepper',
  ], [
    'Rinse the sliced leeks well in a bowl of cold water, as grit hides between the layers, and drain.',
    'Melt the butter in a large pan. Add the leeks, onion and a pinch of salt, cover, and soften over a low heat for 8 minutes without letting them brown.',
    'Add the potatoes, stock and bay leaf. Bring to the boil, then simmer for 15 minutes until the potatoes fall apart when pressed.',
    'Take out the bay leaf and blend until smooth. Stir in the cream, warm through and season.',
    'Serve with the chives on top.',
  ]),
  shakshuka: recipe(2, 10, 20, [
    '2 tbsp | olive oil', '1 | onion, sliced', '1 | red pepper, sliced', '3 cloves | garlic, sliced', '1 tsp | ground cumin',
    '1 tsp | smoked paprika', '1/2 tsp | chilli flakes', '1 tin (400 g) | chopped tomatoes', '1/2 tsp | sugar', '4 | eggs',
    '50 g | feta, crumbled', '1 handful | coriander, chopped', 'crusty bread, to serve',
  ], [
    'Heat the oil in a wide frying pan that has a lid. Fry the onion and pepper for 8 minutes until soft and starting to catch at the edges.',
    'Add the garlic, cumin, paprika and chilli flakes and stir for 1 minute, until it smells good.',
    'Tip in the tomatoes and sugar with a splash of water. Season and simmer for 6 minutes until thick enough to hold a dip.',
    'Make four dips with the back of a spoon and crack an egg into each. Cover and cook gently for 5 minutes, until the whites are set and the yolks still soft.',
    'Scatter over the feta and coriander. Put the pan on the table and mop up with bread.',
  ]),
  'miso-aubergine': recipe(2, 10, 35, [
    '2 | aubergines', '2 tbsp | sunflower oil', '3 tbsp | white miso', '1 tbsp | mirin', '1 tbsp | maple syrup', '1 tbsp | rice vinegar',
    '1 tsp | sesame oil', '1 tbsp | sesame seeds', '2 | spring onions, sliced', '150 g | jasmine rice',
  ], [
    'Heat the oven to 200°C (180°C fan). Halve the aubergines lengthways and score the flesh deeply in a criss-cross, without cutting through the skin.',
    'Brush with the sunflower oil and roast, cut side up, for 25 minutes until completely soft.',
    'Meanwhile, cook the rice as it says on the packet. Mix the miso, mirin, maple syrup, vinegar and sesame oil to a smooth paste.',
    'Spread the paste over the aubergines, working it into the cuts. Roast for another 8 minutes until dark and bubbling. Watch the last few: miso burns quickly.',
    'Scatter with the sesame seeds and spring onions, and serve with the rice.',
  ]),
  'lamb-ragu': recipe(6, 25, 185, [
    '2 tbsp | olive oil', '1 kg | boneless lamb shoulder, cut into large pieces', '1 | onion, finely chopped', '2 | carrots, finely chopped',
    '2 sticks | celery, finely chopped', '4 cloves | garlic, crushed', '2 tbsp | tomato purée', '250 ml | red wine',
    '2 tins (400 g each) | chopped tomatoes', '300 ml | lamb or beef stock', '2 sprigs | rosemary', '2 | bay leaves', '500 g | pappardelle',
    '50 g | Parmesan, grated', 'salt and black pepper',
  ], [
    'Season the lamb. Heat the oil in a large casserole and brown the meat in batches, about 10 minutes in all. Give it room, or it will stew. Set aside.',
    'Turn the heat down. Soften the onion, carrots and celery in the same pan for 12 minutes, scraping up whatever has stuck.',
    'Add the garlic and tomato purée and cook for 2 minutes. Pour in the wine and let it reduce by half.',
    'Return the lamb with the tomatoes, stock, rosemary and bay. Bring to a gentle simmer, put the lid on slightly ajar and cook over the lowest heat for 2 hours 30 minutes, stirring now and then.',
    'Take out the herbs. Shred the lamb with two forks, stir it back in and season. If it is thin, bubble it without the lid for a few minutes.',
    'Boil the pappardelle in salted water. Keep back a cupful of the water, then toss the pasta with the ragu and enough of the water to make it glossy. Serve with the Parmesan.',
  ]),
  'dal-makhani': recipe(4, 20, 160, [
    '250 g | whole black lentils (urad dal), soaked overnight', '1 tin (400 g) | kidney beans, drained', '60 g | butter', '1 | onion, finely chopped',
    '4 cloves | garlic, crushed', '1 thumb | ginger, grated', '2 | green chillies, slit', '2 tsp | ground cumin', '2 tsp | ground coriander',
    '1 tsp | garam masala', '1 tsp | Kashmiri chilli powder', '400 g | tomato passata', '75 ml | double cream', 'salt', 'naan or rice, to serve',
  ], [
    'Drain and rinse the soaked lentils. Cover with 1.5 litres of fresh water, bring to the boil and boil for 10 minutes, skimming off any foam.',
    'Turn down and simmer for 1 hour 15 minutes, until the lentils crush easily between finger and thumb. Top up the water if they start to show.',
    'Meanwhile, melt most of the butter in another pan and fry the onion for 15 minutes until golden. Add the garlic, ginger and green chillies for 2 minutes, then the cumin, coriander and chilli powder.',
    'Add the passata and cook for 10 minutes, until the butter begins to separate at the edges.',
    'Stir this into the lentils with the kidney beans and a good teaspoon of salt. Simmer very gently for 1 hour, stirring often and pressing some of the lentils against the side of the pan, until thick and creamy.',
    'Stir in the garam masala, the cream and the last of the butter. Check the salt and serve with naan or rice.',
  ]),
  'fish-pie': recipe(4, 25, 50, [
    'For the top:', '1 kg | floury potatoes, peeled and cut into chunks', '40 g | butter', '50 ml | milk', '50 g | mature Cheddar, grated',
    'For the filling:', '400 ml | milk', '1 | bay leaf', '300 g | skinless cod or haddock', '200 g | skinless smoked haddock', '40 g | butter',
    '40 g | plain flour', '150 g | raw peeled prawns', '100 g | frozen peas', '1 small bunch | dill, chopped', 'salt and white pepper',
  ], [
    'Boil the potatoes in salted water for 15 minutes until tender. Drain, let them steam dry, then mash with the butter and milk.',
    'Heat the oven to 200°C (180°C fan). Put the 400 ml of milk in a wide pan with the bay leaf and all the fish. Bring just to a simmer, poach for 5 minutes, then lift out the fish and keep the milk.',
    'Melt the butter in a clean pan, stir in the flour and cook for 1 minute. Add the milk a little at a time through a sieve, stirring, until you have a smooth sauce. Season with white pepper.',
    'Flake the fish into large pieces in a baking dish, checking for bones. Add the prawns, peas and dill, and pour over the sauce.',
    'Spoon the mash on top from the edges inwards, rough it up with a fork and scatter with the cheese. Bake for 25 minutes until golden and bubbling, and the prawns are pink all through.',
  ]),
  'thai-green-curry': recipe(4, 15, 25, [
    '1 tbsp | sunflower oil', '4 tbsp | green curry paste', '1 tin (400 ml) | coconut milk', '200 ml | chicken stock',
    '500 g | skinless chicken thighs, cut into strips', '1 | aubergine, diced', '150 g | green beans, halved', '4 | lime leaves',
    '1 tbsp | fish sauce', '2 tsp | palm or light brown sugar', '1 | lime, juice only', '1 handful | Thai basil', '300 g | jasmine rice',
  ], [
    'Heat the oil in a wok and fry the curry paste for 2 minutes, stirring, until it smells strong.',
    'Add a third of the coconut milk and let it bubble for 3 minutes, until the oil starts to come out of it.',
    'Stir in the chicken to coat it. Pour in the rest of the coconut milk and the stock, add the aubergine and lime leaves, and simmer for 12 minutes. Put the rice on now.',
    'Add the green beans and simmer for 5 minutes, until they are just tender and the chicken is cooked through with no pink left.',
    'Stir in the fish sauce, sugar and lime juice. Taste: it should be salty, sweet and sharp at once. Finish with the basil and serve with the rice.',
  ]),
  'mushroom-risotto': recipe(4, 15, 30, [
    '20 g | dried porcini', '1.2 litres | hot vegetable stock', '60 g | butter', '400 g | chestnut mushrooms, sliced', '1 | onion, finely chopped',
    '2 cloves | garlic, crushed', '300 g | risotto rice', '150 ml | dry white wine', '50 g | vegetarian hard cheese, finely grated',
    '1 handful | flat-leaf parsley, chopped', 'salt and black pepper',
  ], [
    'Soak the porcini in 200 ml of the hot stock for 10 minutes. Lift them out and chop them, and strain the liquid back into the rest of the stock. Keep the stock warm.',
    'Fry the chestnut mushrooms in a third of the butter over a high heat for 6 minutes until well browned. Season and set aside.',
    'Melt another third of the butter in the same pan and soften the onion for 5 minutes. Add the garlic, porcini and rice, and stir for 1 minute.',
    'Pour in the wine and stir until it has gone. Add the stock a ladle at a time, stirring often and waiting for each to be taken up, for about 18 minutes. The rice should be tender with a little bite.',
    'Take it off the heat and beat in the last of the butter and the cheese. Fold in the mushrooms and parsley, put the lid on and rest for 2 minutes. It should run a little when you tilt the plate.',
  ]),
  'lemon-roast-chicken': recipe(4, 15, 85, [
    '1.6 kg | whole chicken', '50 g | soft butter', '2 | lemons', '4 cloves | garlic, one crushed and three whole', '4 sprigs | thyme, leaves of two picked',
    '800 g | potatoes, cut into chunks', '1 | onion, cut into wedges', '2 tbsp | olive oil', '200 ml | chicken stock', 'salt and black pepper',
  ], [
    'Take the chicken out of the fridge and heat the oven to 200°C (180°C fan). Mix the butter with the zest of one lemon, the crushed garlic, the thyme leaves and plenty of seasoning.',
    'Loosen the skin over the breast with your fingers and push most of the butter underneath. Rub the rest all over. Put half a lemon, the whole garlic and the thyme sprigs inside. Wash your hands and the board well.',
    'Toss the potatoes and onion with the oil in a large roasting tin. Sit the chicken on top and squeeze over the juice of one lemon.',
    'Roast for 1 hour 10 minutes, turning the potatoes once. It is done when the juices run clear from the thickest part of the thigh and nothing is pink. Give it another 10 minutes if you are not sure.',
    'Lift the chicken on to a board and rest it for 15 minutes, with the potatoes back in the oven to crisp.',
    'Pour off most of the fat, put the tin on the hob with the stock and scrape and bubble it into a gravy. Sharpen with the rest of the lemon.',
  ]),
  'salmon-teriyaki': recipe(2, 10, 15, [
    '2 fillets | salmon, skin on', '3 tbsp | soy sauce', '2 tbsp | mirin', '1 tbsp | clear honey', '1 thumb | ginger, finely grated',
    '1 clove | garlic, crushed', '1 tbsp | sunflower oil', '150 g | sushi or jasmine rice', '200 g | tenderstem broccoli', '1 tsp | sesame seeds',
  ], [
    'Put the rice on to cook. Mix the soy sauce, mirin, honey, ginger and garlic.',
    'Pat the salmon dry. Heat the oil in a non-stick frying pan and cook the salmon, skin side down, for 5 minutes until the skin is crisp.',
    'Turn it over and cook for 2 minutes. Meanwhile, steam the broccoli for 4 minutes.',
    'Pour the sauce round the fish and let it bubble for 2 minutes, spooning it over, until sticky and shining.',
    'Serve on the rice with the broccoli, the rest of the sauce and the sesame seeds.',
  ]),
  'chickpea-tagine': recipe(4, 15, 35, [
    '2 tbsp | olive oil', '1 | onion, sliced', '3 cloves | garlic, crushed', '1 thumb | ginger, grated', '2 tbsp | ras el hanout',
    '1 tbsp | harissa', '1 | butternut squash, peeled and cubed', '2 tins (400 g each) | chickpeas, drained', '1 tin (400 g) | chopped tomatoes',
    '300 ml | vegetable stock', '100 g | dried apricots, halved', '1 | lemon, juice only', '250 g | couscous', '30 g | flaked almonds, toasted',
    '1 small bunch | coriander, chopped',
  ], [
    'Heat the oil in a wide pan and soften the onion for 8 minutes. Add the garlic, ginger, ras el hanout and harissa and cook for 1 minute.',
    'Stir in the squash, chickpeas, tomatoes, stock and apricots. Season, bring to the boil, then cover and simmer for 20 minutes until the squash is tender.',
    'Take off the lid and bubble for 5 minutes to thicken.',
    'Meanwhile, put the couscous in a bowl with a pinch of salt, pour over 300 ml of boiling water, cover and leave for 5 minutes. Fluff it up with a fork.',
    'Stir the lemon juice into the tagine. Serve over the couscous with the almonds and coriander.',
  ]),
  'black-bean-tacos': recipe(2, 15, 10, [
    '1/2 | red onion, thinly sliced', '2 | limes', '1 tbsp | olive oil', '2 cloves | garlic, crushed', '1 tsp | ground cumin',
    '1 tsp | smoked paprika', '1 tbsp | chipotle paste', '1 tin (400 g) | black beans, drained', '1 | avocado', '150 g | sweetcorn, drained if tinned',
    '6 small | corn tortillas', '1 handful | coriander', '1/4 | red cabbage, finely shredded',
  ], [
    'Squeeze one lime over the red onion with a pinch of salt, scrunch it together and leave it to turn pink.',
    'Heat the oil and fry the garlic, cumin and paprika for 30 seconds. Add the chipotle paste, beans and a splash of water, and cook for 5 minutes, crushing about half the beans.',
    'Char the sweetcorn in a hot dry pan for 3 minutes. Mash the avocado with the juice of half the other lime and some salt.',
    'Warm the tortillas in the same dry pan for 20 seconds on each side and keep them wrapped in a clean tea towel.',
    'Fill each with avocado, beans, cabbage, corn, pink onion and coriander. Serve with the last of the lime.',
  ]),
  'tarte-tatin': recipe(6, 25, 50, [
    '6 | eating apples, such as Braeburn', '100 g | caster sugar', '80 g | butter, cubed', '1 | vanilla pod, split', '1 pinch | flaky sea salt',
    '320 g | all-butter puff pastry', '1 tbsp | plain flour, for rolling', 'crème fraîche, to serve',
  ], [
    'Peel, halve and core the apples. Heat the oven to 200°C (180°C fan).',
    'Scatter the sugar over a 22 cm ovenproof frying pan and melt it over a medium heat without stirring, swirling the pan, until it is the colour of conkers. Take care: caramel burns badly.',
    'Take it off the heat, stir in the butter, vanilla and salt, then pack in the apples, round side down and as tight as they will go. Cook over a low heat for 15 minutes.',
    'Roll the pastry on a floured board to the thickness of a pound coin and cut a circle a little wider than the pan. Lay it over the apples, tuck the edge down inside and prick it a few times.',
    'Bake for 30 minutes until the pastry is risen and deep golden.',
    'Leave to stand for 5 minutes. Put a large plate on top and, with oven gloves on, turn the whole thing over in one go. Serve warm with crème fraîche.',
  ]),
  'sticky-toffee-pudding': recipe(6, 20, 40, [
    'For the pudding:', '200 g | dates, stoned and chopped', '1 tsp | bicarbonate of soda', '80 g | soft butter', '150 g | dark brown sugar', '2 | eggs',
    '175 g | self-raising flour', '1 tsp | vanilla extract',
    'For the sauce:', '100 g | butter', '150 g | dark brown sugar', '200 ml | double cream', '1 pinch | flaky sea salt',
  ], [
    'Heat the oven to 180°C (160°C fan) and butter a 20 cm square dish. Pour 200 ml of boiling water over the dates and bicarbonate of soda and leave for 10 minutes. Mash with a fork.',
    'Beat the butter and sugar until lighter in colour, then beat in the eggs one at a time. Fold in the flour, then the vanilla and the dates with their water. The batter will be loose.',
    'Pour into the dish and bake for 35 minutes, until a skewer comes out clean.',
    'Meanwhile, melt the butter and sugar for the sauce in a pan. Add the cream and salt and bubble for 3 minutes until glossy.',
    'Prick the hot pudding all over and pour on a third of the sauce. Leave for 5 minutes, then serve with the rest.',
  ]),
  'lemon-posset': recipe(4, 12, 8, [
    '400 ml | double cream', '100 g | caster sugar', '2 | lemons, zest only', '60 ml | lemon juice, from the same lemons', '100 g | raspberries', '8 | shortbread biscuits',
  ], [
    'Put the cream, sugar and lemon zest in a large pan. Bring slowly to the boil, stirring until the sugar has melted.',
    'Let it bubble gently for 3 minutes. Watch it, as cream boils over in a moment.',
    'Take it off the heat and stir in the lemon juice. It will thicken a little straight away.',
    'Leave for 5 minutes, strain into a jug and pour into four small glasses.',
    'Chill for at least 3 hours, until set. Top with the raspberries and serve with the shortbread.',
  ]),
  'chocolate-fondant': recipe(4, 18, 12, [
    '100 g | dark chocolate (70% cocoa), chopped', '100 g | butter, plus extra for the moulds', '1 tbsp | cocoa powder, for the moulds', '2 | eggs',
    '2 | egg yolks', '100 g | caster sugar', '80 g | plain flour', '1 pinch | flaky sea salt', 'vanilla ice cream, to serve',
  ], [
    'Heat the oven to 200°C (180°C fan). Butter four small pudding moulds generously, dust with the cocoa and tap out the extra.',
    'Melt the chocolate and butter in a bowl over a pan of barely simmering water. Leave to cool for 5 minutes.',
    'Whisk the eggs, yolks and sugar for 4 minutes until pale and thick. Fold in the chocolate, then sift over the flour and salt and fold until no streaks are left.',
    'Divide between the moulds, stopping a little below the rim. They can wait in the fridge at this point: bake them 2 minutes longer if so.',
    'Bake for 11 minutes, until the tops are set and just coming away from the sides.',
    'Stand for 1 minute, run a knife round each, turn out on to plates and serve at once with the ice cream.',
  ]),
  'rhubarb-crumble': recipe(4, 15, 40, [
    'For the fruit:', '600 g | rhubarb, cut into 3 cm pieces', '80 g | caster sugar', '1 | orange, zest and juice', '1 tsp | ground ginger',
    'For the crumble:', '150 g | plain flour', '100 g | cold butter, cubed', '80 g | demerara sugar', '50 g | porridge oats', 'custard, to serve',
  ], [
    'Heat the oven to 190°C (170°C fan). Toss the rhubarb with the caster sugar, orange zest and juice and ginger in a baking dish.',
    'Rub the butter into the flour with your fingertips until it looks like coarse breadcrumbs with a few bigger lumps. Stir in the demerara sugar and oats.',
    'Scatter the crumble over the fruit without pressing it down.',
    'Bake for 40 minutes, until the top is golden and pink juice is bubbling up at the edges.',
    'Leave to settle for 10 minutes, then serve with custard.',
  ]),
};
