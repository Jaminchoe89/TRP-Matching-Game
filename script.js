import { createScene } from "./scene.js?v=20261223h";
import { DIGITS } from "./digits.js?v=20261223h";
import { playSound, setMusicUrgent, startMusic, stopMusic, unlockAudio } from "./audio.js?v=20261223h";

const V = "20261223h";
const TURN_LENGTH = 20;
const CARD_COUNT = 12;
const TARGET_MATCHED_PAIRS = 3;
const CARD_BACK_IMAGE = `./assets/cards/Back.png?v=${V}`;
const FACE = {
  experience: { image: `./assets/cards/Front 1.png?v=${V}`, name: "Experience, 1937" },
  scale: { image: `./assets/cards/Front 2.png?v=${V}`, name: "Scale, US $1.86 trn" },
  expertise: { image: `./assets/cards/Front 3.png?v=${V}`, name: "Expertise, 750+" },
  reach: { image: `./assets/cards/Front 4.png?v=${V}`, name: "Reach, 50+" },
  confidence: { image: `./assets/cards/Front 5.png?v=${V}`, name: "T. Rowe Price, Invest with confidence" },
};
// Six pairs. The brand card appears four times, and any two of the four match.
const PAIRS = [...Object.keys(FACE), "confidence"];

const state = {
  timer: TURN_LENGTH,
  timerHandle: null,
  turnHandle: null,
  endOverlayHandle: null,
  cards: [],
  flipped: [],
  lockBoard: false,
  finished: false,
  started: false,
};

const { animate } = window.Motion;
const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const playfield = document.querySelector(".playfield");
const gameBoard = document.querySelector("#game-board");
const timerLabel = document.querySelector("#timer");
const timerArt = document.querySelector("#timer-art");
const timerRing = document.querySelector(".timer-ring");
const gameOverlay = document.querySelector("#game-overlay");
const overlayPanel = document.querySelector(".overlay-panel");
const overlayGreeting = document.querySelector("#overlay-greeting");
const overlayLogo = document.querySelector("#overlay-logo");
const overlayMessage = document.querySelector("#overlay-message");
const overlayInstructions = document.querySelector("#overlay-instructions");
const overlayButton = document.querySelector("#overlay-button");
const headerLogo = document.querySelector(".hud h1");
let stage = null;

// Centre the panel, but keep it below the header wordmark's clear space when the screen is tall enough.
const placeOverlay = new ResizeObserver(() => {
  const height = overlayPanel.offsetHeight;
  const centred = (window.innerHeight - height) / 2;
  const top = headerLogo.getBoundingClientRect().bottom;
  const fits = top + height + 14 <= window.innerHeight;
  overlayPanel.style.top = fits && top > centred ? `${top - centred}px` : "";
});
[overlayPanel, headerLogo, gameBoard].forEach((element) => placeOverlay.observe(element));

// Transparent buttons sit over the 3D cards: they take taps and keyboard focus.
const buttons = Array.from({ length: CARD_COUNT }, (_, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "card-hit";
  button.dataset.index = index;
  gameBoard.appendChild(button);
  return button;
});

function shuffle(items) {
  const copy = [...items];

  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }

  return copy;
}

function createDeck() {
  return shuffle(PAIRS.flatMap((face) => [face, face])).map((face) => ({ face, matched: false }));
}

function updateButtons() {
  buttons.forEach((button, index) => {
    const card = state.cards[index];
    const faceUp = card.matched || state.flipped.includes(index);
    const label = faceUp ? FACE[card.face].name : "face down";
    button.setAttribute("aria-label", `Card ${index + 1}, ${label}${card.matched ? ", matched" : ""}`);
    button.disabled = !state.started;
    if (document.body.classList.contains("flat")) {
      // No WebGL: show the flat artwork instead.
      button.style.backgroundImage = `url("${faceUp ? FACE[card.face].image : CARD_BACK_IMAGE}")`;
    }
  });
}

// The number is drawn in the brand headline typeface; the text stays for screen readers.
function drawTimer() {
  let x = 0;
  const paths = [...String(state.timer)].map((digit) => {
    const { width, path } = DIGITS[digit];
    const mark = `<path transform="translate(${x} 0)" d="${path}" />`;
    x += width + 3;
    return mark;
  });
  timerArt.setAttribute("viewBox", `0 0 ${x - 3} 90`);
  timerArt.innerHTML = paths.join("");
}

function updateTimer() {
  timerLabel.textContent = String(state.timer);
  drawTimer();
  timerRing.style.setProperty("--timer-progress", state.timer / TURN_LENGTH);
  const urgent = state.started && state.timer <= 5;
  timerRing.classList.toggle("urgent", urgent);
  if (urgent && !calm) {
    animate(timerRing, { scale: [0.86, 1] }, { duration: 0.45 });
  }
}

function matchedPairCount() {
  return state.cards.filter((card) => card.matched).length / 2;
}

function showOverlay(buttonLabel, message = "", greeting = "") {
  overlayGreeting.textContent = greeting;
  overlayGreeting.hidden = !greeting;
  overlayMessage.textContent = message;
  overlayMessage.hidden = !message;
  overlayLogo.hidden = Boolean(message);
  overlayInstructions.hidden = Boolean(message);
  overlayButton.textContent = buttonLabel;
  gameOverlay.classList.remove("hidden");
  if (!calm) {
    animate(
      overlayPanel,
      { opacity: [0, 1], y: [40, 0], rotateX: [-18, 0], scale: [0.94, 1] },
      { type: "spring", duration: 0.7, bounce: 0.25 }
    );
  }
}

function clearTimers() {
  window.clearInterval(state.timerHandle);
  window.clearTimeout(state.turnHandle);
  window.clearTimeout(state.endOverlayHandle);
}

function resetBoard() {
  clearTimers();
  stopMusic();
  state.cards = createDeck();
  state.flipped = [];
  state.lockBoard = false;
  state.finished = false;
  state.started = false;
  state.timer = TURN_LENGTH;
  updateTimer();
  updateButtons();
}

function showIntroOverlay() {
  resetBoard();
  if (stage) {
    stage.idle = true;
    stage.gather();
  }
  showOverlay("Start");
}

function buildEndMessage(matchedPairs) {
  const pairLabel = matchedPairs === 1 ? "pair" : "pairs";

  if (matchedPairs >= TARGET_MATCHED_PAIRS) {
    return `Well done! You matched ${matchedPairs} ${pairLabel} and won a prize.`;
  }

  if (matchedPairs >= 1) {
    return `You matched ${matchedPairs} ${pairLabel}. So close, thanks for playing!`;
  }

  return "You matched 0 pairs. Thanks for giving it a try!";
}

function finishGame() {
  clearTimers();
  state.finished = true;
  state.started = false;
  stopMusic();
  updateButtons();
  const matchedPairs = matchedPairCount();
  const won = matchedPairs >= TARGET_MATCHED_PAIRS;
  playSound(won ? "win" : "timeup");
  if (won) stage?.celebrate();
  showOverlay("Play Again", buildEndMessage(matchedPairs), won ? "恭喜发财" : "");
  state.endOverlayHandle = window.setTimeout(showIntroOverlay, 5000);
}

function startTimer() {
  state.timerHandle = window.setInterval(() => {
    state.timer -= 1;
    updateTimer();

    if (state.timer <= 0) {
      finishGame();
      return;
    }

    if (state.timer <= 5) {
      if (state.timer === 5) setMusicUrgent();
      playSound("tick", { rate: 1 + (5 - state.timer) * 0.06 });
    }
  }, 1000);
}

function checkForMatch() {
  const [first, second] = state.flipped;

  if (state.cards[first].face === state.cards[second].face) {
    state.cards[first].matched = true;
    state.cards[second].matched = true;
    state.flipped = [];
    state.lockBoard = false;
    playSound("match", { rate: 1 + (matchedPairCount() - 1) * 0.04 });
    stage?.match([first, second]);
    updateButtons();
    if (matchedPairCount() === CARD_COUNT / 2) finishGame();
    return;
  }

  playSound("mismatch");
  stage?.mismatch([first, second]);
  state.turnHandle = window.setTimeout(() => {
    stage?.flip(first, false);
    stage?.flip(second, false);
    state.turnHandle = window.setTimeout(() => {
      state.flipped = [];
      state.lockBoard = false;
      updateButtons();
    }, 280);
  }, 180);
}

function handleCardClick(event) {
  const button = event.target.closest(".card-hit");

  if (!button || state.lockBoard || state.finished || !state.started) {
    return;
  }

  const index = Number(button.dataset.index);

  if (state.cards[index].matched || state.flipped.includes(index)) {
    return;
  }

  state.flipped.push(index);
  playSound("flip", { rate: 0.95 + Math.random() * 0.1 });
  stage?.flip(index, true);
  updateButtons();

  if (state.flipped.length === 2) {
    state.lockBoard = true;
    state.turnHandle = window.setTimeout(checkForMatch, 340);
  }
}

function startGame() {
  resetBoard();
  state.started = true;
  gameOverlay.classList.add("hidden");
  if (stage) {
    stage.idle = false;
    stage.deal();
    stage.setFaces(state.cards.map((card) => FACE[card.face].image));
  }
  updateButtons();
  playSound("start");
  startMusic();
  startTimer();
}

overlayButton.addEventListener("click", () => {
  unlockAudio();
  if (state.finished) {
    showIntroOverlay();
  } else {
    startGame();
  }
});
gameBoard.addEventListener("click", handleCardClick);

resetBoard();
overlayButton.disabled = true;

try {
  stage = await createScene({
    canvas: document.querySelector("#stage"),
    boardArea: gameBoard,
    timerArea: timerRing,
    clearArea: document.querySelector(".hud h1"),
    faceUrls: Object.values(FACE).map((face) => face.image),
    backUrl: CARD_BACK_IMAGE,
    ramUrl: `./assets/scene/ram.png?v=${V}`,
    raysUrl: `./assets/scene/rays.png?v=${V}`,
    onLayout(boxes, board) {
      const area = gameBoard.getBoundingClientRect();
      boxes.forEach((box, index) => {
        Object.assign(buttons[index].style, {
          left: `${box.left - area.left}px`,
          top: `${box.top - area.top}px`,
          width: `${box.width}px`,
          height: `${box.height}px`,
        });
      });
      playfield.style.setProperty("--board-width", `${board.width}px`);
    },
  });
} catch (error) {
  console.warn("3D view unavailable, using flat cards", error);
  document.body.classList.add("flat");
}

overlayButton.disabled = false;
showIntroOverlay();
