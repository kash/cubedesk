# Scramble generation and previews

Use `generateScramble(type, seed)` for deterministic output. Omit the seed for a fresh scramble. The worker, synchronous fallback and server use the same implementation. Each puzzle builds its search tables on first use. The timer prepares the next scramble in the worker so a solve can start without waiting for another search.

## Random states

- **2×2, Skewb and Pyraminx** each split a position into two independently sampled sets of sticker arrangements. Breadth-first traversal gives each arrangement a minimum distance from solved. The search combines those bounds, rejects positions below the event minimum and finds an 11-turn path. The minima are 4, 7 and 6 turns respectively. The 2×2 search favors fewer front turns and fewer transitions between R and F. Pyraminx tips are sampled separately.
- **3×3** samples corner and edge permutations with matching parity, then assigns balanced twists and flips. The first search orients all pieces and places the four middle-layer edges in their slice. The second search solves the permutations with U and D turns and side half-turns. The solver derives move and distance tables locally. It searches from both ends along all three axes and uses a fixed node budget for shortening a solution so identical seeds work across devices. The 21-turn limit applies before any blindfolded orientation moves.
- **Square-1** samples a shape that can be sliced, two piece permutations and the middle layer orientation. The shape graph includes permutation parity. A search from both ends rejects positions solvable in fewer than 11 moves, counting each turn pair and each slash as one move. The solver restores cube shape and then solves the permutations.
- **4×4** samples centers, wings and corners and rejects solved and one-turn states in every orientation. The search groups opposite centers, separates the two wings of each edge into different sets, then solves the centers and pairs the wings. It finishes the reduced cube with the 3×3 solver. Replaying the scramble can reach the sampled position in any of the 24 whole-cube orientations.

The 4×4 implementation builds its own moves and search tables. [NOTICE.txt](NOTICE.txt) identifies the published three-phase method. The build includes its MIT notice in the web and server artifacts.

## Compatibility

Version 2 changes seeded output for 2×2 (including one-handed), 4×4, Skewb, Pyraminx and Square-1. Version 3 changes 3×3 (including one-handed, Mirror and blindfolded) and the reduced 3×3 finish on 4×4. The same seeds still select the same puzzle positions as version 2. Stored solves retain their literal scramble strings. Previews replay those strings independently of the search. Cube previews rotate sticker coordinates and return each face in row order.

The match seed combines the match ID and solve index. The socket reports `SCRAMBLE_VERSION` and the server pairs players who share the same generator for the chosen event. Unversioned clients count as version 1. Deploy the server and web client together and let active matches finish before switching. Old tabs should refresh. The timer also uses the version to separate prefetched scrambles.

[The version 3 fixtures](fixtures/scrambles-v3.json) use seeds `golden:0` through `golden:3` for each type. They follow the iOS puzzle test format, including the native polygon order and color names. Cube faces are listed in U, L, F, R, B, D order. Clock has no preview. Preserve these samples when updating search order, move notation or randomness. If seeded output must change, coordinate the next version with the match compatibility check and the native client.
