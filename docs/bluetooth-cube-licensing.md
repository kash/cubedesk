# Bluetooth cube licensing review (CD-111)

CubeDesk replaced the GAN Gen 1, GiiKER, GoCube and Rubik’s Connected drivers on web and iOS, along with the web AES table initializer. This review covers the drivers below and leaves CubeDesk's own license unchanged.

| Component                       | Basis                                                                      | Decision                                                        |
| ------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------- |
| GAN Gen 1, web                  | New driver from a description of device behavior                           | Keep                                                            |
| GAN Gen 1, Swift                | Native driver based on the replacement web protocol and fixtures           | Keep                                                            |
| MoYu AI 2023 and MHC            | MIT adaptations                                                            | Keep both Bluetooth library notices                             |
| MoYu32                          | Local packet handling, shared MIT transport, device constants from csTimer | Keep the code and notices                                       |
| QiYi AI and Tornado V4 AI       | Local driver, MIT protocol examples and recorded device traffic            | Keep the code and include the Schwartz notice on both platforms |
| GoCube / Rubik’s Connected      | New drivers from an MIT protocol description and device recordings         | Keep the protocol notice                                        |
| GiiKER, web                     | MIT transport and sticker mapping, new report parser                       | Keep the Takahashi notice                                       |
| GiiKER, Swift                   | Native move reader based on the new web driver and MIT device data         | Keep the Takahashi notice                                       |
| Web AES                         | NIST FIPS 197 forward table and computed inverse                           | Keep                                                            |
| Swift AES                       | Apple CommonCrypto                                                         | No change needed                                                |

## Evidence

The original review compared [web main at 0cede478](https://github.com/kash/cubedesk/tree/0cede47805a62cf7123837f597d6b36d1630258d/client/util) with [iOS at 2ad91c4b](https://github.com/kash/cubedesk/tree/2ad91c4b64603558e9a9ce889d4205dfaf275289/ios/CubeDeskKit/Sources/CubeDeskSmartCube) on `kash/ios`. Paths start at `client/util` and `CubeDeskSmartCube` respectively. The web drivers are identical on those revisions.

The October 4, 2026 implementation notes describe the [web change introducing Gen 1, MHC and QiYi](https://github.com/kash/cubedesk/commit/e97f3811b43a09fbdb9d38f4594b4f901088ba8c). The December 24 port used the web drivers as its reference and checked Swift behavior against web transcripts. The [Swift commit](https://github.com/kash/cubedesk/commit/b026c30a16a01de4c614d1db578e0d3e1e72cf29) includes the drivers and fixtures. The private development records establish what was consulted. The links below pin the public source comparisons.

The review distinguishes implementation choices from packet fields, algorithms and other functional requirements under [17 USC §102(b)](https://www.law.cornell.edu/uscode/text/17/102) and [Copyright Office Circular 61](https://www.copyright.gov/circs/circ61.pdf). For constant comparisons, the review expanded csTimer's `KEYS` arrays using its [LZString URI decoder](https://github.com/cs0x7f/cstimer/blob/bac3a983ceab24fd24cfe4f32d327b0fb61cd879/src/js/lib/lzstring.js) and compared the integer values in order.

## GAN Gen 1 · original GAN356 i

The [replacement web driver](../client/util/gan/gen1.ts) was written from a packet and behavior description using CubeDesk's shared APIs. It checks the three firmware fields separately. For facelets it normalizes the byte pairs once, reads a continuous stream of 48 three-bit colors with `BitReader`, supplies the six centers by sticker position and checks the color counts. State polling emits the unseen suffix of the six-turn history, expanding doubles into two quarter turns. The shared GATT queue serializes state, facelet and battery reads.

[CD-114](https://linear.app/kashg/issue/CD-114/replace-the-gpl-derived-gan-gen-1-driver-on-ios) replaced the [Swift driver](../ios/CubeDeskKit/Sources/CubeDeskSmartCube/Drivers/GanGen1Driver.swift) using the [new web implementation](https://github.com/kash/cubedesk/blob/d793540d9176cf3d2250e74fab867617a0238d5f/client/util/gan/gen1.ts) and the GAN-1234 transcript. Firmware 1.0.8 through 1.0.255 and 1.1.x use the cube’s System ID and the existing [CommonCrypto transport](../ios/CubeDeskKit/Sources/CubeDeskSmartCube/Protocols/SaltedCipher.swift). Other versions use plain reads. Each connection takes a fresh move counter before requesting stickers. The driver reads the packed colors with `BitReader` and validates the pieces with `CubeState`.

### Why the original drivers were replaced

The October 4 implementation report describes the [original web driver](https://github.com/kash/cubedesk/blob/0cede47805a62cf7123837f597d6b36d1630258d/client/util/gan/gen1.ts) as “ported from csTimer” and explicitly records taking the two firmware keys from it. The original Swift port predates the web replacement.

- Chen Shuang's [April 2019 parser](https://github.com/cs0x7f/cstimer/blob/6658060b55d387232bb41baec5194f6c75fd35ba/src/js/giiker.js#L230-L240) already has the paired-byte XOR indexing, descending shifts and center insertion at shift 12 found in the original web `parseFacelets`. The [later F2 loop][gan] retains that structure.
- The [September 2019 firmware handling](https://github.com/cs0x7f/cstimer/blob/624e1e90ef97fa6953868d73d65466b8bfec2ed0/src/js/bluetooth.js#L200-L244) combines the same version mask, minor-version lookup and reversed hardware ID as the original web `readEncryptionKey`. The [original Swift driver](https://github.com/kash/cubedesk/blob/2ad91c4b64603558e9a9ce889d4205dfaf275289/ios/CubeDeskKit/Sources/CubeDeskSmartCube/Drivers/GanGen1Driver.swift#L113-L133) retained the firmware selection and byte addressing while inserting centers by sticker index.
- Both 16-byte keys match [csTimer entries 0–1][keys] and [cubing.js key10/key11](https://github.com/cubing/cubing.js/blob/1d90023cba9a124ed6c5adabc52850a65ea4a453/src/cubing/bluetooth/smart-puzzle/gan.ts#L48-L53). Both new drivers retain these two device constants for compatibility. The latter source ([MPL-2.0 or GPL-3.0-or-later](https://github.com/cubing/cubing.js/blob/1d90023cba9a124ed6c5adabc52850a65ea4a453/package.json)) corroborates the device data but cannot relicense the port.

## MoYu

- **AI 2023 (AiCube).** [gan/cube.ts](../client/util/gan/cube.ts) and Swift `Devices/SmartCubeDriverResolution.swift` select GAN Gen 2. The second key/IV pair matches [Fedotov's definitions][fedotov] and [csTimer entries 4–5][keys]. This is part of the [MIT adaptation](https://github.com/kash/cubedesk/commit/1e72156aea7f0bef62bf96dd73cdea809b528299), including [shared web transport](../client/util/smart-cube/connection.ts) and Swift `Protocols/SaltedCipher.swift`. Retain Fedotov's notice.
- **WeiLong V10/V11 AI (MoYu32).** [moyu/cube.ts](../client/util/moyu/cube.ts) and Swift `Protocols/EncryptionKeys.swift` contain the same key and IV as [csTimer][moyu32] and [Oliva's MIT driver][oliva32]. The Swift header expressly credits csTimer for the MoYu key. The October 4 development record describes using a separate csTimer parser as a reference for 500 states and 500 move batches. That comparison parser was not shipped. Swift `Protocols/MoYu/MoYu32Protocol.swift` shares csTimer's six face indices, exactly reproducible by looking up each `URFDLB` letter in `FBUDLR`, as [web](../client/util/moyu/protocol.ts) does. The bit reader, serial-based event output and [V11 startup and gyro changes](https://github.com/kash/cubedesk/commit/609b4e81eb0404aee4814b93840a89942a6d60dd) support a local implementation of the [original driver](https://github.com/kash/cubedesk/commit/d9bf86561f9066e8a73164872155ad480d08d165).
- **Original AI (MHC).** [moyu/mhc.ts](../client/util/moyu/mhc.ts) and `Drivers/MoYuMHCDriver.swift` use signed turn increments like [Oliva][mhc], unlike [csTimer's unsigned read][moyu]. The original implementation notes explicitly credit Oliva for turn decoding. Retain the same MIT notices for framing and the sticker map. CubeDesk tracks requests by command and ID and generates the solved payload. All 54 indices follow from `DLBRFU` mapped to `URFDLB`, reversing the four side faces. Swift uses ranges. Web differs from [Oliva's earlier table][v1] at zero-based positions 29 and 36. CubeDesk already had 15 and 26 on October 4, before [upstream corrected those cells on October 16](https://github.com/poliva/smartcube-web-bluetooth/commit/5dd5337004708adf11ddcd7b83eca4b42ddecd75).

## QiYi AI and X-Man Tornado V4 AI

[Web connection](../client/util/qiyi/cube.ts) · [web protocol](../client/util/qiyi/protocol.ts) · Swift `Protocols/QiYi/{QiYiCipher,QiYiProtocol}.swift`

The fixed key matches [csTimer][qiyi], [Oliva][olivaqi] and [Flying-Toast's MIT specification][toast]. Both platforms match the specification's hello prefix, sync bytes and state request. Some example bytes have unknown significance. Preserve them for compatibility. Both generate solved stickers and use bitwise CRC-16/MODBUS instead of copying the example app's 256-entry table. Conditional acknowledgement at byte 91 follows the specification. csTimer acknowledges every state change in the reviewed version.

**The ten-move limit matches both devices.** The original development record names csTimer, Flying-Toast and Oliva's Tornado recording, and identifies the specification as the source of reset. [csTimer][qiyi] also limits replay to ten. [Oliva][olivaqi] scans all eleven candidate history slots. The packet layout alone cannot distinguish these approaches.

Oliva's [QiYi AI capture][qy-capture] and [Tornado V4 AI capture][xmd-capture] each contained 30 state changes. In every packet, bytes 36–45 were all `FF`. Bytes 46–90 held up to nine previous moves, each a four-byte timestamp followed by a move code. All 450 populated records matched the corresponding earlier turns. Adding the current move at byte 34 gives ten. This establishes the behavior for these recordings without assuming a universal firmware limit.

CubeDesk validates the codes, takes only the contiguous newer moves and emits serial-numbered events. csTimer updates a cubie model and compares the reconstructed state. The shared count, offsets and playback order are explained by the recordings. There is no evidence of a copied history routine beyond those functional similarities.

### Address lookup for MoYu32 and QiYi

The web `guessMoyuMacAddresses` and `guessQiyiMacAddresses` helpers and Swift `Devices/SmartCubeFamily.swift` contain the same model prefixes as [Oliva's address list](https://github.com/poliva/smartcube-web-bluetooth/blob/44f1f091c6e980d9cc31e6d2863c4437eca3ab3c/src/smartcube/attachment/mac-candidates.ts). CubeDesk tries the MY32 variants in a different order. Treat the short lists as shared device data and retain the MIT credit. The match does not identify who first observed them.

## GoCube and Rubik’s Connected on web

The [previous driver](https://github.com/kash/cubedesk/blob/ed594a72a28028b010da33cb85c0a75f8ee92ac3/client/components/timer/smart-cube/bluetooth/particula.ts) closely matched [csTimer’s GoCube implementation](https://github.com/cs0x7f/cstimer/blob/fc627f0970d8982c758200430bb60d7554f984b0/src/js/bluetooth.js#L526-L615). The replacement uses the [GoCube BLE specification][gocube] and recorded messages from [GoCube][go-capture] and [Rubik’s Connected][rubiks-capture]. The [Bluetooth adapter](../client/components/timer/smart-cube/bluetooth/particula.ts) subscribes to reports and requests state and battery in sequence. CubeDesk still asks the user to confirm the cube is solved.

The [decoder](../client/util/gocube/protocol.ts) checks the frame length, delimiters and byte sum before reading a report. With white up and green in front, the six color codes correspond to `BFUDRL`. The specification’s unfolded diagram places red in front. To put green in front, read the top grid a quarter turn counterclockwise and the bottom grid clockwise. The four side grids stay upright.

Replaying all 294 notifications from the two recordings reproduced the 70 turns and four battery readings. All eight state reports matched the positions obtained by applying the recorded turns to a solved cube in cubejs. The [CubeDesk GoCube transcript][go-transcript] also passed, including multi-turn packets. Live pairing and reconnect still need a hardware check.

## GiiKER on web

[CD-116](https://linear.app/kashg/issue/CD-116) corrects the original MIT-only assessment. The [old helpers][giiker-old] and [move conversion][giiker-move] closely matched [cubing.js][giiker-cubing]. Its [decoder change][giiker-change] dates to December 2019 and the [reviewed version][giiker-gpl] declared GPL-3.0-or-later. Both production builds at `1b0574d1` included the helpers. No separate permission was established for that code.

Keep Koki Takahashi’s [MIT notice][mitgiiker] for the [Bluetooth utility](../client/components/timer/smart-cube/bluetooth/giiker_util.ts) and sticker mapping adapted from [hakatashi/giiker][giiker-mit]. The [fork’s author][giiker-fork] traces encrypted report support to an earlier [csTimer discussion][giiker-discussion]. The [matching key bytes][giiker-key] corroborate the device data. The [fork’s MIT notice](https://github.com/kabelbinder/giiker/blob/50db5d58e0417749fe5815e72856b90a1afa43b1/LICENSE) credits Takahashi separately.

CubeDesk replaced the matching code with a [new parser](../client/util/giiker/protocol.ts) that reads the 16 state bytes and the latest turn from the Bluetooth view. For encrypted reports it applies the two selected key ranges to those 17 bytes. Only 32 device constants are needed because the highest index is 15 + 16 = 31. CubeDesk’s bit reader extracts the piece IDs, twists and flips directly. The timer still receives one clockwise turn for codes 1 and 2 and one counterclockwise turn for codes 3 and 9.

After `pnpm build`, both SmartCube source maps contained the current driver sources. The old helpers (`probablyEncrypted`, `decryptState`, `getNibble`, `decodeState` and `giikerMoveToAlgMove`) were absent from JavaScript and source maps throughout `dist` and `build/server`. Both copies of `smart-cube-notices.txt` matched the [source notice](../public/smart-cube-notices.txt).

Replaying the [i3SE capture][giiker-capture] through the compiled drivers with simulated GATT reproduced the solved initial state, all 30 moves and two battery readings. All 30 resulting states matched both the recording and cubejs. Disconnect, reconnect, cancellation during setup and all six faces with each of the four turn codes on plain reports passed. All eight [older samples][giiker-samples] produced a solved state. The first sample gives `R'` in both the old and new drivers despite the author’s white-face label. Live pairing and reconnect still need a physical cube.

## GiiKER, GoCube and Rubik’s Connected on iOS

The [GiiKER driver](../ios/CubeDeskKit/Sources/CubeDeskSmartCube/Drivers/GiikerDriver.swift) reads only the latest turn at byte 16. For encrypted reports, the two selectors can each address one of 16 values. Those values match entries 16 through 31 in the [MIT reference][giiker-key] and [web parser](../client/util/giiker/protocol.ts). The first report establishes a baseline. Identical reports are ignored, including the repeated initial snapshot in the [i3SE recording][giiker-capture]. Two successive turns of the same face still count when the reports differ. iOS expands half turns into two quarter turns.

The [GoCube and Rubik’s Connected driver](../ios/CubeDeskKit/Sources/CubeDeskSmartCube/Drivers/ParticulaDriver.swift) follows the [MIT protocol description][gocube] and [web parser](../client/util/gocube/protocol.ts). It checks framing, length and checksum, then accepts a batch only if every turn is valid. Both iOS drivers report turns and battery levels. The app asks the user to confirm a solved cube on initial connection and tracks its position from turns.

Swift replay of the i3SE, [GoCube][go-capture] and [Rubik’s Connected][rubiks-capture] recordings matched 100 turns and six battery readings. Simulated connections covered discovery, solved confirmation, a disconnect after the first turn, automatic reconnect, battery polling and relaunch. Live pairing and reconnect still need a hardware check.

## Web AES initializer

The [original web initializer](https://github.com/kash/cubedesk/blob/1e72156aea7f0bef62bf96dd73cdea809b528299/client/util/gan/aes.ts#L21-L39) closely resembled a [CC BY-SA 4.0 example][wiki] in its paired variables, shift sequence, rotation helper and loop termination. The development record did not establish direct copying. The initializer and rotation helper have both been removed.

[smart-cube/aes.ts](../client/util/smart-cube/aes.ts) now uses the 256 values from [NIST FIPS 197, Table 4][fips] in row order. It builds the inverse by swapping input and output indices as specified in [§5.3.2, Table 6](https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.197-upd1.pdf#page=31). Swift uses CommonCrypto.

## Distribution and verification

- CubeDesk declares [GPL-3.0-or-later](../package.json). [csTimer's license][gpl] and [project statement][statement] identify GPLv3. Apply GPLv3 to the original port and its Swift derivative and do not assume permission for later versions. When distributing a covered build, preserve notices, identify changes and provide the license and corresponding source under [GPLv3 §§4–6 and 10](../LICENSE.md). Attribution alone does not grant proprietary rights.
- The [web notices](../public/smart-cube-notices.txt) include the [Fedotov][mitgan], [Oliva and Fedotov][mitmulti], [Schwartz][mitqi], [Takahashi][mitgiiker] and [oddpetersson][mitgo] grants. The build includes `smart-cube-notices.txt` alongside both the browser and server bundles. The [iOS acknowledgements][ios] include the same five MIT notices. The MoYu and QiYi source references to csTimer document protocol details. The [GitHub project](https://github.com/Flying-Toast/qiyi_smartcube_protocol/blob/dec3ac226192eff7642e6c5a48e1e8c4982a77f0/README.md) points to the licensed Codeberg repository.

### Compatibility checks

- The web Gen 1 driver passed the [GAN-1234 transcript](https://github.com/kash/cubedesk/blob/2ad91c4b64603558e9a9ce889d4205dfaf275289/ios/CubeDeskKit/Tests/SmartCubeTests/Fixtures/protocols.json) through simulated GATT reads. The same 45 data reads were replayed for firmware 1.0.7, 1.0.8, 1.0.255, 1.1.0, 1.1.255 and the unrecognized 1.2.0 fallback. Encrypted inputs were generated with Node's AES. Checks also covered 600 randomized sticker layouts, [published move and battery samples](https://github.com/cubing/cubing.js/blob/1d90023cba9a124ed6c5adabc52850a65ea4a453/src/cubing/bluetooth/docs/gan356i.md), counter wrap, dropped reads, retries, detach and reconnect.
- The [Swift fixtures](../ios/CubeDeskKit/Tests/SmartCubeTests/Fixtures/protocols.json) include the plain GAN-1234 transcript and synthetic 1.0.8 and 1.1.0 reports encrypted with Node’s AES. The latter cover counter wrap, a half turn, cube state and battery. Separate replay across the six versions above and 2.0.0 matched all 5,875 web events, including 700 generated positions. Simulated connections exercised short reads, read failures, automatic reconnect and reconnect after relaunch.
- All 512 forward and inverse entries matched the standard and the prior build. AES passed the standard test vector and 2,000 random key/block comparisons with Node.
- Replaying 1,693 notifications from [nine GAN, MoYu and QiYi captures](https://github.com/poliva/smartcube-web-bluetooth/tree/44f1f091c6e980d9cc31e6d2863c4437eca3ab3c/captures) produced identical events and replies before and after the AES change. The MY33 recording lists 31 moves. Both CubeDesk builds emitted 32.
- Six [Swift protocol tests][tests] passed on macOS during the original review. The 282 recorded QiYi notifications produced matching events and writes in the web and Swift replay harnesses.
- No live cube was available. Pairing, sustained polling and reconnect on a physical GAN356 i still need a hardware check.

[gocube]: https://github.com/oddpetersson/gocube-protocol/blob/696e25e6ccb621493cb987c28cbb0877656fe425/README.md
[mitgo]: https://github.com/oddpetersson/gocube-protocol/blob/696e25e6ccb621493cb987c28cbb0877656fe425/LICENSE
[go-capture]: https://github.com/poliva/smartcube-web-bluetooth/blob/2077416d6c828ec926dee424cf1bbfe4c0f25a47/captures/fixture_GoCube_gocube_2026-04-14T11-43-52.json
[rubiks-capture]: https://github.com/poliva/smartcube-web-bluetooth/blob/2077416d6c828ec926dee424cf1bbfe4c0f25a47/captures/fixture_Rubiks_Connected_gocube_2026-04-14T11-50-17.json
[go-transcript]: https://github.com/kash/cubedesk/blob/8b306f466a616a2b17ef42f0fa5c953b8cdb070f/ios/CubeDeskKit/Tests/SmartCubeTests/Fixtures/protocols.json
[giiker-old]: https://github.com/kash/cubedesk/blob/1b0574d1/client/components/timer/smart-cube/bluetooth/giiker_util.ts#L334-L360
[giiker-move]: https://github.com/kash/cubedesk/blob/1b0574d1/client/components/timer/smart-cube/bluetooth/giiker_util.ts#L393-L427
[giiker-cubing]: https://github.com/cubing/cubing.js/blob/324dfec9b3264855f06b3c11ca0286febc873dcc/src/cubing/bluetooth/smart-puzzle/giiker.ts#L76-L110
[giiker-change]: https://github.com/cubing/cubing.js/commit/276a2f119d8f6eb0c85b662fc67fca63b245ee68
[giiker-gpl]: https://github.com/cubing/cubing.js/blob/324dfec9b3264855f06b3c11ca0286febc873dcc/package.json#L7
[giiker-mit]: https://github.com/hakatashi/giiker/blob/9a5f8f4b1cea4b8aca074747fd43fc5638dc10ae/index.js
[giiker-fork]: https://github.com/hakatashi/smart-cube-timer/issues/37#issuecomment-569691211
[giiker-discussion]: https://github.com/hakatashi/smart-cube-timer/issues/37#issuecomment-527325643
[giiker-key]: https://github.com/kabelbinder/giiker/blob/50db5d58e0417749fe5815e72856b90a1afa43b1/index.js#L335
[giiker-capture]: https://github.com/poliva/smartcube-web-bluetooth/blob/44f1f091c6e980d9cc31e6d2863c4437eca3ab3c/captures/fixture_Giiker_i3SE_giiker_2026-04-14T11-42-39.json
[giiker-samples]: https://github.com/hakatashi/smart-cube-timer/issues/37#issuecomment-526507337
[mitgiiker]: https://github.com/hakatashi/giiker/blob/9a5f8f4b1cea4b8aca074747fd43fc5638dc10ae/LICENSE
[qy-capture]: https://github.com/poliva/smartcube-web-bluetooth/blob/44f1f091c6e980d9cc31e6d2863c4437eca3ab3c/captures/fixture_QY-QYSC-S-A0E6________qiyi_2026-04-14T11-37-22.json
[xmd-capture]: https://github.com/poliva/smartcube-web-bluetooth/blob/44f1f091c6e980d9cc31e6d2863c4437eca3ab3c/captures/fixture_XMD-TornadoV4-i-034C__qiyi_2026-04-14T11-46-25.json
[wiki]: https://en.wikipedia.org/w/index.php?title=Rijndael_S-box&oldid=1375216810
[fips]: https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.197-upd1.pdf#page=22
[keys]: https://github.com/cs0x7f/cstimer/blob/bac3a983ceab24fd24cfe4f32d327b0fb61cd879/src/js/hardware/gancube.js#L50-L59
[gan]: https://github.com/cs0x7f/cstimer/blob/bac3a983ceab24fd24cfe4f32d327b0fb61cd879/src/js/hardware/gancube.js#L438-L451
[moyu32]: https://github.com/cs0x7f/cstimer/blob/bac3a983ceab24fd24cfe4f32d327b0fb61cd879/src/js/hardware/moyu32cube.js
[moyu]: https://github.com/cs0x7f/cstimer/blob/bac3a983ceab24fd24cfe4f32d327b0fb61cd879/src/js/hardware/moyucube.js#L70-L100
[qiyi]: https://github.com/cs0x7f/cstimer/blob/bac3a983ceab24fd24cfe4f32d327b0fb61cd879/src/js/hardware/qiyicube.js
[gpl]: https://github.com/cs0x7f/cstimer/blob/bac3a983ceab24fd24cfe4f32d327b0fb61cd879/LICENSE
[statement]: https://github.com/cs0x7f/cstimer/blob/bac3a983ceab24fd24cfe4f32d327b0fb61cd879/src/lang/en-us.php#L14-L15
[fedotov]: https://github.com/afedotov/gan-web-bluetooth/blob/65173e2cdd0fa38ef384f237f6da8d76c177ed1e/src/gan-cube-definitions.ts#L27-L36
[mitgan]: https://github.com/afedotov/gan-web-bluetooth/blob/65173e2cdd0fa38ef384f237f6da8d76c177ed1e/LICENSE.txt
[mitmulti]: https://github.com/poliva/smartcube-web-bluetooth/blob/44f1f091c6e980d9cc31e6d2863c4437eca3ab3c/LICENSE.txt
[oliva32]: https://github.com/poliva/smartcube-web-bluetooth/blob/44f1f091c6e980d9cc31e6d2863c4437eca3ab3c/src/smartcube/protocols/moyu32.ts
[olivaqi]: https://github.com/poliva/smartcube-web-bluetooth/blob/44f1f091c6e980d9cc31e6d2863c4437eca3ab3c/src/smartcube/protocols/qiyi.ts
[mhc]: https://github.com/poliva/smartcube-web-bluetooth/blob/44f1f091c6e980d9cc31e6d2863c4437eca3ab3c/src/smartcube/protocols/moyu-mhc.ts
[v1]: https://github.com/poliva/smartcube-web-bluetooth/blob/44f1f091c6e980d9cc31e6d2863c4437eca3ab3c/src/smartcube/protocols/moyu-v1.ts#L16-L26
[toast]: https://codeberg.org/Flying-Toast/qiyi_smartcube_protocol/src/commit/0c1d02eaac7097d246709fb211da58478b351863/README.md
[mitqi]: https://codeberg.org/Flying-Toast/qiyi_smartcube_protocol/src/commit/0c1d02eaac7097d246709fb211da58478b351863/LICENSE
[ios]: ../ios/CubeDeskKit/Sources/CubeDeskUI/Settings/Acknowledgement.swift
[tests]: https://github.com/kash/cubedesk/blob/2ad91c4b64603558e9a9ce889d4205dfaf275289/ios/CubeDeskKit/Tests/SmartCubeTests/ProtocolGoldenTests.swift
