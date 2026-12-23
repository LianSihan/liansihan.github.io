# liansihan.github.io

My portfolio: a normal page about my games, with a small 3D world on top where you drive a bus from one project to the next. At sea it rides a rubber duck.

![A green double-decker bus on an island in front of a block of flats](assets/img/share.jpg)

**[Take the bus](https://liansihan.github.io/#tour)** or [just read the page](https://liansihan.github.io/).

## How it works

- `index.html` holds all the content. It works without JavaScript, and the cards in the 3D world are copied from it, so everything is written once.
- `src/tour/map.js` has the islands, the ground height and the route finding for the self-driving bus.
- `src/tour/bus.js` is the driving. It is a small arcade model, not a physics engine.
- `src/tour/kit.js` builds every model from flat-coloured shapes and gives them the ink outline. There are no model files.
- `src/tour/islands.js` is the scenery, one function per stop.

Built with [three.js](https://threejs.org). The fonts are [Grandstander](https://github.com/Etcetera-Type-Co/Grandstander) and [Figtree](https://github.com/erikdkennedy/figtree).

## Working on it

```sh
npm install
npm run dev     # local server, rebuilds on reload
npm test        # drives every route and jumps every ramp
npm run build   # writes assets/js, which GitHub Pages serves
```
