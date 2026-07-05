# Dreamion — Game Design Document

## Short description (max 150 chars)



## Long description (max 500 chars)



## Controls


## Goal of the game

## General
In GENERAL for all work: Do your work on a high-fidelity basis, don't do just good enough! that's important. Make the interactions feel good,
add vfx juice where applicable (take care of optimizing to not overload the CPU/GPU).
Don't take shortcuts to save on tokens or implementation time.

The game starts right into the first scene and has no usual main-menu.

The game needs to be fully responsive (all mobile orientations, min portrait sizes: 320x658px, tablet and desktop sizes) and optimized for mobile portrait and landscape play,
but also tablets and desktop (up to fullscreen). Don't use fixed pixel values if possible, use percentage or vw and vh to define size relations.
Take safe-area into account. Take into account that images are
not selectable like in normal web environments, but allow drag and click events to perform game logic.
Follow web-game standards: fast jump into the game by optimizing hot-path loading and delaying uncritical assets until after
the game has started to show.

Save all state variables in one object named `dreamion_state`.

---