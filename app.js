const QUESTIONS = [
  { japanese: '寿司を食べる', romaji: 'sushiwotaberu' },
  { japanese: '新鮮なまぐろ', romaji: 'shinsennamaguro' },
  { japanese: '今日はいい天気', romaji: 'kyouhaiitenki' },
  { japanese: 'プログラミング', romaji: 'puroguramingu' },
  { japanese: '素早く正確に', romaji: 'subayakuseikakuni' },
  { japanese: '海老とたまご', romaji: 'ebitotamago' },
  { japanese: 'ご注文は何ですか', romaji: 'gochuumonhanandesuka' },
  { japanese: '練習は力になる', romaji: 'renshuuhachikaraninaru' },
  { japanese: '落ち着いて入力', romaji: 'ochitsuitenyuuryoku' },
  { japanese: '回転寿司へ行こう', romaji: 'kaitenzushiheikou' },
  { japanese: 'キーボードを見ない', romaji: 'ki-bo-dowominai' },
  { japanese: '集中して挑戦', romaji: 'shuuchuushitechousen' }
];

// 同じ仮名に対して受け付ける代表的なローマ字表記。
// 左端の表記を最初に表示し、別表記の入力が確定したら表示も切り替える。
const ROMAJI_ALTERNATIVES = {
  sha: ['sha', 'sya'], shu: ['shu', 'syu'], sho: ['sho', 'syo'],
  cha: ['cha', 'tya'], chu: ['chu', 'tyu'], cho: ['cho', 'tyo'],
  shi: ['shi', 'si'], chi: ['chi', 'ti'], tsu: ['tsu', 'tu'],
  ji: ['ji', 'zi'], fu: ['fu', 'hu']
};
const ALTERNATIVE_KEYS = Object.keys(ROMAJI_ALTERNATIVES)
  .sort((a, b) => b.length - a.length);
const EVOLUTION_IMAGES = ['evol_1.PNG', 'evol_2.PNG', 'evol_3.PNG', 'evol_4.PNG'];
const EVOLUTION_STEP = 20;

const elements = {
  duration: document.querySelector('#duration'),
  startButton: document.querySelector('#startButton'),
  gameImage: document.querySelector('#gameImage'),
  growthRemaining: document.querySelector('#growthRemaining'),
  growthFill: document.querySelector('#growthFill'),
  timeLeft: document.querySelector('#timeLeft'),
  averageKps: document.querySelector('#averageKps'),
  currentKps: document.querySelector('#currentKps'),
  completedWords: document.querySelector('#completedWords'),
  accuracy: document.querySelector('#accuracy'),
  misses: document.querySelector('#misses'),
  message: document.querySelector('#message'),
  game: document.querySelector('#game'),
  japanese: document.querySelector('#japanese'),
  romaji: document.querySelector('#romaji'),
  result: document.querySelector('#result'),
  resultText: document.querySelector('#resultText')
};

let state = createInitialState();
let animationId = null;

function createInitialState() {
  return {
    playing: false, duration: 60, startedAt: 0, question: null,
    questionIndex: -1, segments: [], segmentIndex: 0,
    segmentInput: '', activeOptions: [], completedRomaji: '',
    correct: 0, misses: 0, questionMisses: 0, inputLockedUntil: 0,
    completed: 0, recentCorrectTimes: []
  };
}

function startGame() {
  cancelAnimationFrame(animationId);
  state = createInitialState();
  state.duration = Number(elements.duration.value);
  state.playing = true;
  state.startedAt = performance.now();
  document.body.classList.remove('is-waiting');
  document.body.classList.add('is-playing');
  elements.duration.disabled = true;
  elements.startButton.textContent = 'リスタート';
  elements.result.hidden = true;
  elements.message.textContent = '';
  updateGrowth();
  elements.game.focus();
  selectQuestion();
  updateStats(state.duration);
  animationId = requestAnimationFrame(tick);
}

function selectQuestion() {
  let nextIndex;
  do nextIndex = Math.floor(Math.random() * QUESTIONS.length);
  while (QUESTIONS.length > 1 && nextIndex === state.questionIndex);
  state.questionIndex = nextIndex;
  state.question = QUESTIONS[nextIndex];
  state.segments = createRomajiSegments(state.question.romaji);
  state.segmentIndex = 0;
  state.segmentInput = '';
  state.activeOptions = [...state.segments[0].options];
  state.completedRomaji = '';
  state.questionMisses = 0;
  elements.game.classList.remove('has-miss');
  elements.japanese.textContent = state.question.japanese;
  renderRomaji();
}

function createRomajiSegments(romaji) {
  const segments = [];
  for (let index = 0; index < romaji.length;) {
    const key = ALTERNATIVE_KEYS.find(candidate => romaji.startsWith(candidate, index));
    if (key) {
      segments.push({ options: ROMAJI_ALTERNATIVES[key] });
      index += key.length;
    } else {
      segments.push({ options: [romaji[index]] });
      index += 1;
    }
  }
  return segments;
}

function renderRomaji() {
  if (!state.question) return;
  const segment = state.segments[state.segmentIndex];
  const displayedOption = state.activeOptions[0] ?? segment.options[0];
  const typed = state.completedRomaji + state.segmentInput;
  const untypedCurrentSegment = displayedOption.slice(state.segmentInput.length);
  const laterSegments = state.segments
    .slice(state.segmentIndex + 1)
    .map(item => item.options[0])
    .join('');
  const untyped = untypedCurrentSegment + laterSegments;
  const current = untyped.slice(0, 1);
  const remaining = untyped.slice(1);
  elements.romaji.replaceChildren(
    span(typed, 'typed'), span(current, 'current'), span(remaining, 'remaining')
  );
}

function span(text, className) {
  const node = document.createElement('span');
  node.className = className;
  node.textContent = text;
  return node;
}

function handleKeydown(event) {
  if (!state.playing) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    finishGame(true);
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
  if (performance.now() < state.inputLockedUntil) {
    event.preventDefault();
    return;
  }

  const character = event.key.toLowerCase();
  event.preventDefault();
  handleCharacter(character);
}

function handleCharacter(character) {
  const nextInput = state.segmentInput + character.toLowerCase();
  const matchingOptions = state.activeOptions.filter(option => option.startsWith(nextInput));

  if (matchingOptions.length === 0) {
    state.misses += 1;
    state.questionMisses += 1;
    state.inputLockedUntil = performance.now() + 500;
    elements.game.classList.add('has-miss');
    elements.message.textContent = state.questionMisses >= 2
      ? '2回ミスしたため、次の問題へ移ります（0.5秒待機）'
      : 'ミス：0.5秒間入力できません';

    if (state.questionMisses >= 2) selectQuestion();
    clearLockMessageWhenReady();
    updateStats(getRemainingSeconds());
    return;
  }

  state.correct += 1;
  state.recentCorrectTimes.push(performance.now());
  updateGrowth();
  state.segmentInput = nextInput;
  state.activeOptions = matchingOptions;

  const completedOption = matchingOptions.find(option => option === nextInput);
  if (completedOption) advanceSegment(completedOption);
  else renderRomaji();

  updateStats(getRemainingSeconds());
}

function clearLockMessageWhenReady() {
  const lockedUntil = state.inputLockedUntil;
  setTimeout(() => {
    if (state.playing && state.inputLockedUntil === lockedUntil) {
      elements.message.textContent = '';
    }
  }, 510);
}

function advanceSegment(completedOption) {
  state.completedRomaji += completedOption;
  state.segmentIndex += 1;
  state.segmentInput = '';

  if (state.segmentIndex === state.segments.length) {
    state.completed += 1;
    selectQuestion();
    return;
  }

  state.activeOptions = [...state.segments[state.segmentIndex].options];
  renderRomaji();
}

function getRemainingSeconds(now = performance.now()) {
  return Math.max(0, state.duration - (now - state.startedAt) / 1000);
}

function tick(now) {
  if (!state.playing) return;
  const remaining = getRemainingSeconds(now);
  updateStats(remaining, now);
  if (remaining <= 0) return finishGame();
  animationId = requestAnimationFrame(tick);
}

function updateStats(remaining, now = performance.now()) {
  const elapsed = Math.max(0, Math.min(state.duration, state.duration - remaining));
  state.recentCorrectTimes = state.recentCorrectTimes.filter(time => now - time <= 1000);
  const total = state.correct + state.misses;
  elements.timeLeft.textContent = remaining.toFixed(1);
  elements.averageKps.textContent = elapsed > 0 ? (state.correct / elapsed).toFixed(2) : '0.00';
  elements.currentKps.textContent = String(state.recentCorrectTimes.length);
  elements.completedWords.textContent = String(state.completed);
  elements.accuracy.textContent = total ? (state.correct / total * 100).toFixed(1) : '100.0';
  elements.misses.textContent = String(state.misses);
}

function finishGame(forced = false) {
  const elapsed = Math.max(0.001, Math.min(
    state.duration,
    (performance.now() - state.startedAt) / 1000
  ));
  state.playing = false;
  cancelAnimationFrame(animationId);
  document.body.classList.remove('is-playing');
  document.body.classList.add('is-waiting');
  elements.duration.disabled = false;
  elements.startButton.textContent = 'もう一度';
  elements.message.textContent = forced ? '強制終了しました' : '終了しました';
  elements.japanese.textContent = '';
  elements.romaji.replaceChildren();
  updateStats(0);
  elements.averageKps.textContent = (state.correct / elapsed).toFixed(2);
  const total = state.correct + state.misses;
  const accuracy = total ? state.correct / total * 100 : 100;
  elements.resultText.textContent = `完了 ${state.completed}問 / 正しく入力 ${state.correct}打 / 平均 ${(state.correct / elapsed).toFixed(2)}打/秒 / 正確率 ${accuracy.toFixed(1)}% / ミス ${state.misses}回`;
  elements.result.hidden = false;
}

function updateGrowth() {
  const level = Math.min(
    Math.floor(state.correct / EVOLUTION_STEP),
    EVOLUTION_IMAGES.length - 1
  );
  const isMaxLevel = level === EVOLUTION_IMAGES.length - 1;
  const progressInLevel = isMaxLevel
    ? EVOLUTION_STEP
    : state.correct % EVOLUTION_STEP;
  const remaining = isMaxLevel
    ? 0
    : EVOLUTION_STEP - progressInLevel;

  elements.gameImage.src = EVOLUTION_IMAGES[level];
  elements.growthRemaining.textContent = isMaxLevel ? '0' : String(remaining);
  elements.growthFill.style.width = `${progressInLevel / EVOLUTION_STEP * 100}%`;
}

elements.startButton.addEventListener('click', startGame);
document.addEventListener('keydown', handleKeydown);
document.addEventListener('click', () => {
  if (state.playing) elements.game.focus();
});
updateGrowth();
