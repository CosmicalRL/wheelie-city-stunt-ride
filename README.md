# Wheelie City Stunt Ride

Build a playable 2D side-scrolling motorcycle wheelie stunt game inspired by Steezy Stunter using HTML5 Canvas and vanilla JavaScript.

Core Mechanics & Physics:

• Create a side-scrolling urban street environment with parallax backgrounds, asphalt road, and speed lines.

• Implement realistic 2D wheelie physics: holding the Gas button (or Up Arrow / W / touch-hold right side) applies torque to lift the front wheel; releasing lets gravity pull it down; holding the Rear Brake (Down Arrow / S / touch-hold left side) quickly drops the front wheel to save a loop-out.

• Add a "loop-out" crash state if the bike tilts past 95 degrees backward, and a "scrape" spark effect with a brief recovery window if the rear fender hits 85–90 degrees.

UI, Balance Gauge & Tricks:

• Display a curved angle/balance meter on screen with a highlighted green "Sweet Spot" zone (around 60–75 degrees). Holding a wheelie in the sweet spot builds a combo multiplier.

• Add 4 trick buttons (Keyboard 1–4 and clickable on-screen buttons): "One-Hander", "Seat Stand", "Knee Knock", and "No-Hander". Holding a trick changes the rider's pose/sprite animation and increases the score multiplier, while making balance slightly more sensitive.

• Include a top HUD showing Distance, Current Combo Score, Multiplier, and Total Cash.

Garage & Progression:

• Save Total Cash and unlocked items in localStorage.

• Create a clean "Garage" modal/tab where players spend cash earned from runs to unlock 3 different bikes (e.g., Dirt Bike, Supermoto, Streetfighter) with different torque and balance stats, plus custom bike paint colors.

• Keep the art style clean, stylized vector graphics with crisp shadows and smooth 60fps animation.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/c2bd0e20-6e0b-56ef-97e5-6d3ce5498739).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
