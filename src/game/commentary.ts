/** Warm, simple, 90s-style commentary. {b} = batter, {p} = page number. */
const LINES: Record<string, string[]> = {
  '1': [
    'Just a single. Pushed to point, {b} jogs across.',
    'One run. Quiet little nudge, sir.',
    'Single taken. Keep the strike moving.',
    'Tapped and run. One more to the total.',
    'Only one, but every run counts in Class Test.',
    'Dabbed towards the water tank. One run.',
    'A quick single, {b} is backing up well.',
    'Page {p}, one run. Steady, steady.',
    'Soft hands, one run. Very sensible.',
  ],
  '2': [
    'Two runs! Good running between the wickets.',
    'Pushed into the gap, they come back for the second.',
    'Two. Nicely placed past the dustbin.',
    'Couple of runs. The fielder was sleeping at mid-on.',
    'Two runs, {b} turning well.',
    'Page {p}. Two more on the board.',
    'Into the gap near the drinking tap. Two.',
    'Running like it is the last bell. Two runs.',
    'Two runs. The scorer is smiling.',
  ],
  '3': [
    'Three runs! Fielder had to chase it to the gate.',
    'Three. The ball stopped just short of the boundary wall.',
    'Good running, three runs to {b}.',
    'Three! Through the covers, fielder slipped on the mud.',
    'Page {p}, three runs. Very good.',
    'They run three. Somebody is out of breath.',
    'Three runs. Pinged it past the PT sir’s cycle.',
    'Three. Nice and busy innings, this.',
    'Pushed hard, three runs. Keep it up.',
  ],
  '4': [
    'Four runs! Straight through the corridor.',
    'FOUR! Hit the staffroom door, that one.',
    'Beautiful shot, four runs. Even the peon clapped.',
    'Four! Cut away past point, nobody moved.',
    'Page {p}, and that is a boundary. Four.',
    'Driven along the ground. Four runs to {b}.',
    'Four! Through the gap near the chalk box.',
    'Shot! Four runs. Write it nicely in the scorebook.',
    'Racing to the boundary wall. Four.',
    'Four runs. Class shot, sir, pure class.',
  ],
  '5': [
    'Five runs! Overthrow from the fielder, very costly.',
    'Five! They kept running while the ball went missing.',
    'Page {p}. Five runs, that is a rare one.',
    'Five runs. The fielder threw it into the bushes.',
    'Five! Ball rolled under the bench, no one could find it.',
    'Running five, {b} will need water after this.',
    'Five runs. Lucky bounce off the flower pot.',
    'Five! Somebody tell the fielders to wake up.',
  ],
  '6': [
    'SIX! Over the school wall, somebody go and get the ball.',
    'Six runs! Onto the roof of the cycle stand.',
    'That is huge! Six, into the neighbour’s garden.',
    'SIX! Even the Principal’s window is not safe today.',
    'Page {p}, and it is a six! What a hit by {b}.',
    'Six runs! The crowd on the back benches is standing up.',
    'Lofted, gone, six! Lost ball, new ball please.',
    'Six! Straight over the bowler’s head.',
    'Maximum! {b} is in full form today.',
    'SIX! Out of the ground and into the canteen.',
  ],
  out: [
    'Out! Page {p}, sir, bad luck.',
    'OUT! Bowled him. The stumps are lying flat.',
    'Out! Caught at the boundary wall, sir.',
    'That is out. {b} walks back, head down.',
    'Gone! Caught behind, the keeper is very happy.',
    'Out! Run out by a mile. Who called for that run?',
    'Page {p}. Out. The book has spoken.',
    'OUT! Plumb in front, the umpire did not even think.',
    'Out! Caught and bowled. Very sad, very sad.',
    'Out. {b}, better luck in the next match.',
  ],
  noball: [
    'No ball! Page {p}, flip again.',
    'No ball. One extra, and a free flip.',
    'Overstepped! No ball, try again.',
    'No ball, sir. Page {p} does not count.',
    'Free run. No ball, flip once more.',
    'No ball! The umpire’s arm is out.',
    'Page {p}, that is a no ball. One extra.',
    'No ball. Lucky escape, flip again.',
  ],
};

const last: Record<string, string> = {};

export function commentary(kind: 'out' | 'noball' | number, batter: string, page: number, rng: () => number = Math.random): string {
  const key = String(kind);
  const pool = LINES[key];
  let line = pool[Math.floor(rng() * pool.length)];
  if (line === last[key]) line = pool[(pool.indexOf(line) + 1) % pool.length];
  last[key] = line;
  const short = batter.split(' ')[0];
  return line.split('{b}').join(short).split('{p}').join(String(page));
}

export const COMMENTARY_POOLS = LINES;

const REMARKS = {
  win: ['Very good. Keep it up.', 'Excellent! Now do your homework.', 'Good effort. Concentrate in class.', 'Well played. Neat work in the scorebook.', '10/10. But no cricket in class!'],
  lose: ['Good effort. Concentrate in class.', 'Try harder. See me after school.', 'Can do better. Practise daily.', 'Fair attempt. Improve your handwriting.', 'Satisfactory. Less flipping, more reading.'],
  tie: ['Equal marks to both. Shake hands.', 'Tie! Both of you, see me after school.', 'Good effort by both. Now open page 1.'],
};

export function teacherRemark(outcome: 'win' | 'lose' | 'tie'): string {
  const pool = REMARKS[outcome];
  return pool[Math.floor(Math.random() * pool.length)];
}
