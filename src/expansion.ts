import {
  apex, arc, cascade, cracks, flag, high, ice, launch, relay, ride,
  route, spikes, spring, steps, swing, transfer, turn, vault,
} from './route.ts'

// Read each line from takeoff to the next rest stop. Stars sit on the
// running jump (arc), at the top of a launch (apex), above the ledge
// (high), or under it (swing).
export const expansion = [
  // Cherry Vale · 13–16
  route(3, 'Petal Path', 'Swing under the ledge for a star!', [
    steps(60, 85, -65), swing, spring(195), flag,
    cracks(50, 40, -80), arc, spikes(96, 25), flag,
    ride(92, 0, 18), high, launch(185), steps(86, 65),
  ]),
  route(3, 'Bloom Lift', 'Catch the lift low. Ride it high!', [
    arc, spring(185, -55), ride(54, 80, 110), flag,
    high, steps(-95, 76, 64), launch(190), flag,
    cracks(48, 0, 72), arc, spring(205), ride(64, 90, 121, 2),
  ]),
  route(3, 'Kite Hill', 'Take turns launching each other!', [
    cracks(35, 67, 80), arc, steps(75, 46), flag,
    launch(180), launch(190), high, ride(0, 100, 124), flag,
    spring(207), turn, steps(82, 91), flag,
    arc, cracks(0, 40, 50), launch(195),
  ]),
  route(3, 'Briar Dash', 'Keep running after the spring!', [
    spikes(98), arc, relay(182), flag,
    launch(185), steps(50, -70, 55), swing, spring(202), flag,
    spikes(106, -35), ride(90, 0, 25, 1), flag,
    high, cracks(56, 48, 28, 66), spring(210),
  ]),

  // Copper Canyon · 17–20
  route(4, 'Red Arches', 'Hold Jump over the thorns!', [
    arc, steps(-70, -85, 60), spikes(108), flag,
    ride(110, 0, -15), swing, cracks(-60, 60, 45), flag,
    spikes(115, 45), spring(191), high, launch(195), flag,
    steps(79, -55, 82), spikes(112),
  ]),
  route(4, 'Dust Devils', 'Leave the cracked stones quickly!', [
    cracks(20, 54, -88, 60), swing, relay(200), flag,
    steps(-65, -70), arc, cracks(45, 66, 25, 65), flag,
    ride(88, 78, 98), high, spikes(108), flag,
    relay(190), launch(190),
  ]),
  route(4, 'Cliff Echo', 'Follow the arrows up and back!', [
    arc, spring(208), steps(79, 92), launch(196), flag,
    turn, steps(88, 72, 52), high, ride(68, 88, 120, 1), flag,
    cracks(50, 61, 72), launch(187), turn, flag,
    arc, steps(87, 65), relay(205), launch(199),
  ]),
  route(4, 'Hot Pursuit', 'Lava rises even while you charge!', [
    arc, cracks(60, 65, 82), spring(198), flag,
    launch(190), high, ride(0, 102, 125, -1), flag,
    relay(193), steps(90, 82), turn, flag,
    steps(88, 83), arc, cracks(52, 48, 64), launch(197),
  ], 36),

  // Moonlit Bay · 21–24
  route(5, 'High Tide', 'Wait for the raft at the edge!', [
    ride(100, 0, 14), swing, steps(-70, -35, 75), flag,
    cracks(30, -50, -20), ride(121, 0, 20, 2), flag,
    high, ride(80, 68, 96, -2), arc, spikes(111), flag,
    ice(-44, 45), spring(215), ride(130, 0, 10),
  ]),
  route(5, 'Pearl Dive', 'One stays up. One swings down!', [
    steps(-72, -63, -55), swing, ice(-34, -35), flag,
    ride(112, 0, -25), cracks(-50, -15, -45), flag,
    swing, spring(204), launch(187), steps(85, 65), flag,
    ride(75, 96, 129), swing, relay(205), launch(195),
  ]),
  route(5, 'Reef Runner', 'Jump before the ice runs out!', [
    arc, ice(-20, -45, 32), cracks(35, -45, 50), flag,
    spikes(118), swing, ride(95, 0, 8, 2), flag,
    ice(-56, 45), spikes(104, -37), arc, relay(197), flag,
    ride(72, 70, 108), cracks(54, 61, 32, 58), spring(220),
  ]),
  route(5, 'Moon Ladder', 'Bring your partner up before turning!', [
    ride(65, 74, 105), arc, spring(208), launch(190), flag,
    turn, steps(95, 73), ride(92, 75, 110, -2), flag,
    high, relay(201), launch(194), turn, flag,
    steps(92, 82), arc, cracks(80, 64, 70), flag,
    ride(0, 117, 140), launch(200),
  ]),

  // Crystal Deep · 25–28
  route(6, 'Glass Slide', 'Brake early on the blue ice!', [
    ice(-35, -36, 50), arc, cracks(0, 42, -62), flag,
    ice(20, 40, -40), spikes(113, 26), flag,
    swing, ride(136, 0, 0), ice(-42, 45), flag,
    spring(197), high, ice(-30, -24, 50), launch(202),
  ]),
  route(6, 'Prism Vault', 'Steer all the way through the bounce!', [
    arc, relay(204), spring(215, -58), flag,
    ride(55, 92, 125), high, launch(195), turn, flag,
    steps(92, 88), ice(20, 35), spikes(112), flag,
    arc, spring(190), relay(207), launch(199),
  ]),
  route(6, 'Fault Line', 'Three cracks, then a safe landing!', [
    cracks(0, -53, 57, 0), swing, spikes(118), flag,
    launch(195), arc, relay(205), flag,
    spikes(121, -44), ride(98, 55, 72, 1), flag,
    cracks(55, 60, 45, 65), high, ice(-35, 46), flag,
    relay(195), cracks(-52, 38, -44, 53),
  ]),
  route(6, 'Molten Core', 'Charge on rock. Run on ice!', [
    spring(196), arc, cracks(64, 44, 74), flag,
    launch(187), ride(60, 89, 120), high, launch(200), flag,
    turn, steps(87, 94), ice(35, 47), flag,
    arc, relay(210), ride(0, 108, 140, 1), flag,
    cracks(80, 70, 40), launch(202),
  ], 41),

  // Jade Ruins · 29–32
  route(7, 'Vine Swing', 'Watch for stars under the ruins!', [
    steps(-85, 67, 92), swing, ride(95, 45, 67), flag,
    cracks(45, -70, 66, 45), arc, spikes(116, 36), flag,
    swing, launch(200), spring(210, -55), flag,
    ride(103, 0, -22, 2), relay(214), cracks(58, 52, 70),
  ]),
  route(7, 'Temple Bells', 'Hold forward across both springs!', [
    arc, cascade(170, 195), steps(65, -84, -55), flag,
    launch(199), high, cracks(45, 68, -82), flag,
    ride(85, 62, 86), cascade(210, 189), turn, flag,
    steps(90, 77), arc, relay(202), flag,
    spikes(115), launch(201),
  ]),
  route(7, 'Lost Bridge', 'Jump when the rafts meet!', [
    transfer(85), swing, steps(-75, -45, 50), flag,
    spikes(116), arc, cracks(38, 35, -45, 25), flag,
    transfer(102), high, launch(198), flag,
    spring(211), cracks(-55, 52, 63), flag,
    transfer(82, 48), relay(196),
  ]),
  route(7, 'Sun Temple', 'Follow the stairs past the thorns!', [
    steps(85, 93, 76), launch(195), arc, relay(207), flag,
    turn, steps(92, 88), spikes(120, 45), flag,
    high, ride(58, 95, 128, -1), launch(198), turn, flag,
    cracks(74, 65, 72), cascade(180, 210), flag,
    arc, spikes(116), ride(68, 99, 122), launch(203),
  ]),

  // Thunderhead · 33–36
  route(8, 'Gust Front', 'Wait for both platforms to line up!', [
    transfer(93, 45), swing, ride(136, 0, 12, 1), flag,
    cracks(-55, -40, 72, 65), arc, ice(37, -40), flag,
    transfer(107, 55), high, spring(210), flag,
    spikes(119), steps(-84, -65, 70), flag,
    relay(214), ride(83, 104, 127, -2),
  ]),
  route(8, 'Flash Jump', 'Three bounces. Keep steering!', [
    arc, cascade(170, 185, 200), ice(-55, -35), flag,
    steps(-70, -82, 60), swing, ride(90, 60, 80), flag,
    cracks(62, 36, -70), relay(210), flag,
    high, launch(198), launch(204), spikes(121), flag,
    cascade(190, 207, 216), launch(200),
  ]),
  route(8, 'Cloud Burst', 'Stay close on the tiny ledges!', [
    cracks(55, 30, 0, 65, 54), arc, spring(216), flag,
    turn, steps(88, 84), transfer(98, 50), flag,
    high, relay(212), cracks(52, 55, 70), flag,
    launch(204), turn, steps(85, 95), flag,
    arc, ride(90, 89, 119), cracks(45, 50, 65, 58), cascade(184, 210),
  ]),
  route(8, 'Storm Eye', 'Use the lifts to outrun the lava!', [
    ride(55, 100, 132), arc, relay(207), flag,
    launch(198), launch(204), turn, flag,
    steps(91, 83), high, ride(0, 120, 144, -1), flag,
    cracks(54, 66, 70), spring(220), turn, flag,
    steps(86, 96), arc, cascade(170, 200), flag,
    transfer(85, 64), launch(205),
  ], 46),

  // Frostfire · 37–40
  route(9, 'Cold Feet', 'Carry speed across the ice!', [
    ice(-25, -30, 44), arc, spikes(118), flag,
    ride(124, 0, 6), cracks(38, -42, 22, -25), flag,
    high, ice(38, 0, -22, 37), spikes(123), flag,
    transfer(110), arc, ice(0, -32, 40), flag,
    relay(211), launch(207), ice(37, -41, 38),
  ], 0),
  route(9, 'Heat Wave', 'Leap as the rafts come together!', [
    arc, spikes(123), transfer(104, 44), flag,
    ice(-42, -38, 44), cracks(52, 35, -30, 61), flag,
    high, ride(136, 0, 16, 1), spikes(114, -35), flag,
    cascade(192, 215), swing, launch(205), flag,
    ice(-40, 45), relay(218), transfer(98, 63),
  ], 0),
  route(9, 'Black Ice', 'Use Pull to brake on slippery ground!', [
    ice(30, 40, 38), high, launch(200), spring(215), flag,
    turn, steps(90, 95), ice(-15, 40, 25), flag,
    arc, spikes(124), relay(211), launch(194), flag,
    turn, steps(88, 89), transfer(110, 55), flag,
    ice(40, 30, 35), arc, cracks(50, 64, 74), flag,
    cascade(194, 196, 221), launch(205),
  ]),
  route(9, 'Steam Vent', 'Chain your bounces above the lava!', [
    arc, cascade(193, 215), cracks(58, 77, 64), flag,
    ice(35, 48), launch(205), launch(198), flag,
    high, ride(77, 100, 134, 2), relay(213), flag,
    turn, steps(92, 85, 77), launch(204), flag,
    arc, ice(35, 45, 32), cracks(55, 47, 66), flag,
    cascade(175, 205, 212), ride(0, 122, 144), launch(208),
  ], 50),

  // Clockwork Sky · 41–44
  route(10, 'Tick Tock', 'Meet in the middle. Jump together!', [
    transfer(108), arc, spikes(124), flag,
    ride(138, 0, 12, -2), swing, transfer(91, 60), flag,
    cracks(50, 30, -45, 67), ride(100, 66, 89), flag,
    high, transfer(119), launch(205), flag,
    relay(216), steps(-80, -55, 74), flag,
    transfer(107, 67), spikes(122),
  ]),
  route(10, 'Pendulum', 'Hang low to find the hidden stars!', [
    steps(-73, -62, 45), swing, ride(144, 0, 4), flag,
    relay(202), spikes(125, 28), swing, launch(198), flag,
    turn, steps(89, 92), transfer(115, 42), flag,
    cracks(61, 52, 70), swing, cascade(205, 217), flag,
    turn, steps(95, 86), ride(92, 87, 116), flag,
    relay(211), transfer(109, 58), launch(206),
  ]),
  route(10, 'Fast Forward', 'Land on the cracks already moving!', [
    arc, cracks(30, 53, 45, 67, 42), relay(215), flag,
    spikes(119, -35), ice(-45, 15, 40), flag,
    high, relay(201), relay(214), flag,
    steps(-87, -80, -65), transfer(118), flag,
    swing, ride(98, 98, 122), cracks(65, 0, 55, 42), flag,
    spikes(125), cascade(180, 190, 220), launch(207),
  ]),
  route(10, 'Clock Tower', 'Catch the lift on its way up!', [
    ride(0, 115, 138), arc, cracks(75, 65, 77), launch(198), flag,
    turn, steps(91, 83), transfer(102, 60), flag,
    spring(219), high, launch(205), turn, flag,
    steps(90, 95), ride(84, 105, 135), relay(213), flag,
    turn, steps(88, 93), arc, cascade(187, 211), flag,
    transfer(96, 72), launch(207), launch(202),
  ], 54),

  // Aurora Pass · 45–48
  route(11, 'Polar Sling', 'Launch from the edge.\nAim across the wide gap!', [
    apex, vault(218, 85), steps(74, -85, 66), flag,
    ice(-30, -35, 44), swing, ride(108, 70, 95), flag,
    vault(223, 74), relay(212), spikes(122), flag,
    high, launch(204), ice(35, -44, 27), flag,
    transfer(114, 55), cracks(38, 66, 52, 70), flag,
    vault(226, 75), cascade(182, 205, 215),
  ]),
  route(11, 'Snow Drift', 'Use Pull before the ice carries you off!', [
    arc, ice(-30, -35, -45, 30), spikes(126), flag,
    relay(206), high, launch(204), turn, flag,
    steps(93, 91), ice(42, 34, 44), transfer(110), flag,
    apex, vault(225, 80), cascade(200, 215), turn, flag,
    steps(88, 89), cracks(45, 62, 50, 70), flag,
    ice(33, -50, 37), launch(206), relay(218), ride(94, 92, 118),
  ]),
  route(11, 'Sky Ribbon', 'Hold forward through the whole chain!', [
    arc, cascade(175, 185, 202, 218), turn, flag,
    steps(92, 95), ice(-35, 30, 45), swing, spring(222), flag,
    launch(208), turn, steps(90, 92), flag,
    cascade(198, 180, 205), transfer(119, 61), flag,
    apex, vault(228, 69), cracks(65, 62, 56, 52), flag,
    ride(110, 72, 85), relay(219), cascade(202, 220),
  ]),
  route(11, 'Whiteout', 'Get above the lava before you launch!', [
    spring(212), arc, relay(204), ice(34, 44), flag,
    launch(207), ride(79, 88, 138), turn, flag,
    steps(91, 87, 93), apex, vault(221, 84), launch(204), flag,
    cracks(58, 72, 74, 65), high, cascade(195, 205), flag,
    turn, steps(94, 92), transfer(98, 67), flag,
    relay(214), launch(202), cascade(204, 218), launch(209),
  ], 57),

  // Ashen Caldera · 49–52
  route(12, 'Lava Skim', 'Take off together at the very edge!', [
    spikes(125), apex, vault(228, 64), flag,
    cracks(-30, 43, -42, 45, -26), transfer(118), flag,
    arc, spikes(128), ice(30, 0, -46, 28), flag,
    ride(136, 0, -8, 2), high, vault(224, 78), spikes(126), flag,
    cracks(-48, 42, -31, 57), transfer(130), flag,
    relay(213), launch(206), spikes(125), vault(228, 70),
  ], 0),
  route(12, 'Ash Cloud', 'Cross the cracks in one run!', [
    arc, cracks(42, 53, 36, 62, 56), relay(218), flag,
    ice(-28, 40), swing, spikes(126, 28), transfer(100, 50), flag,
    cracks(64, 65, 38, 40), vault(222, 85), relay(204), flag,
    turn, steps(93, 86), cracks(65, 75, 40, 55), flag,
    apex, vault(229, 68), launch(205), turn, flag,
    steps(92, 95), spikes(128), relay(218), flag,
    cracks(60, 49, 67, 53, 55), cascade(197, 218),
  ], 0),
  route(12, 'Fire Drill', 'Every flag buys you another chance!', [
    cascade(184, 205), launch(203), arc, cracks(55, 67, 70), flag,
    ride(73, 100, 136), launch(207), turn, flag,
    steps(90, 94), relay(218), high, launch(205), flag,
    cracks(68, 45, 70, 54), cascade(186, 205, 214), flag,
    turn, steps(96, 86), apex, vault(225, 80), flag,
    transfer(110, 69), launch(209), relay(208), flag,
    ice(35, 38, 42), launch(206), launch(210),
  ], 60),
  route(12, 'Eruption', 'Spring up fast. Save time for the lifts!', [
    arc, relay(212), cascade(195, 218), launch(205), flag,
    turn, steps(95, 94), cracks(58, 65, 74, 67), flag,
    transfer(100, 70), high, launch(206), turn, flag,
    steps(94, 96), ride(70, 110, 144, -1), relay(212), flag,
    launch(206), launch(210), turn, flag,
    steps(94, 92), apex, vault(223, 84), cascade(192, 201, 218), flag,
    cracks(76, 64, 72), launch(205), ride(0, 120, 145), launch(211),
  ], 63),

  // Starfall · 53–56
  route(13, 'Orbit', 'Swing below the stars, then climb!', [
    transfer(117, 59), swing, launch(203), cascade(192, 206), flag,
    turn, steps(92, 96), ride(135, 0, 14), flag,
    swing, spikes(124), transfer(109, 62), launch(208), flag,
    turn, steps(94, 95), relay(215), ride(104, 85, 116), flag,
    apex, vault(230, 68), launch(207), turn, flag,
    steps(89, 94), cascade(184, 206, 215), transfer(114, 56), flag,
    ice(20, 40, 35), cracks(62, 64, 54, 66), vault(226, 75),
  ]),
  route(13, 'Meteor Dash', 'Keep the same rhythm across the cracks!', [
    cracks(36, 54, -30, 47, 58), arc, relay(215), flag,
    spikes(127, 30), transfer(120), ice(-35, -38, 30), flag,
    apex, vault(227, 78), cracks(52, 62, 35, 65), flag,
    relay(204), relay(215), spikes(129), flag,
    swing, ride(101, 81, 108, 1), cascade(199, 209, 220), flag,
    cracks(65, 55, 58, 65, 70), transfer(110, 69), flag,
    launch(208), spikes(126), vault(231, 67), relay(219),
  ]),
  route(13, 'Binary Stars', 'Launch twice before the ice!', [
    apex, vault(228, 74), launch(210), ice(30, 42, 26), flag,
    cracks(63, 60, 68, 75), cascade(190, 215), turn, flag,
    steps(95, 92), vault(226, 78), launch(205), flag,
    high, transfer(105, 70), transfer(115, 60), flag,
    relay(217), launch(210), turn, flag,
    steps(96, 93), arc, spikes(129), ice(-34, 27, 40), flag,
    vault(231, 64), vault(225, 84), launch(209), flag,
    cascade(184, 205, 207, 222), launch(212),
  ]),
  route(13, 'Supernova', 'Launch as soon as you land together!', [
    arc, cascade(191, 208, 218), relay(214), flag,
    launch(204), ride(80, 88, 134), turn, flag,
    steps(96, 94), apex, vault(229, 72), cracks(65, 74, 68, 65), flag,
    launch(210), cascade(205, 220), turn, flag,
    steps(92, 95), high, transfer(114, 71), launch(206), flag,
    relay(211), spring(210), launch(208), flag,
    ride(0, 90, 146), turn, steps(96, 94), flag,
    cascade(195, 206, 221), vault(226, 80), launch(212),
  ], 64),

  // Solar Crown · 57–60
  route(14, 'Golden Gate', 'The last crossings need two perfect throws!', [
    ride(135, 0, 7), arc, spikes(129), relay(214), flag,
    cracks(45, 60, 51, 66, 54), swing, transfer(114, 65), flag,
    ice(32, -42, 40), vault(228, 75), launch(209), flag,
    turn, steps(95, 97), cascade(190, 211), spikes(130), flag,
    ride(112, 90, 115), relay(215), turn, flag,
    steps(96, 94), transfer(122, 70), cracks(72, 56, 64), flag,
    ice(35, -42, 32), spikes(125), cascade(199, 218), flag,
    apex, vault(232, 69), vault(228, 81),
  ]),
  route(14, 'Sun Chaser', 'Time the crossings. Race the lava!', [
    cascade(186, 208, 221), launch(208), arc, cracks(66, 69, 73), flag,
    transfer(108, 72), relay(217), turn, flag,
    steps(94, 96), ride(85, 110, 142), launch(212), flag,
    apex, vault(229, 75), cascade(195, 220), turn, flag,
    steps(95, 93, 96), ice(35, 41, 38), launch(209), flag,
    relay(214), ride(0, 125, 147), launch(206), flag,
    turn, steps(94, 95), high, cracks(62, 70, 65, 74), flag,
    cascade(194, 201, 216), launch(210), transfer(110, 69), launch(212),
  ], 65),
  route(14, 'Halo Run', 'Look below the ledges for all three stars!', [
    transfer(119, 59), swing, spikes(126), vault(228, 76), flag,
    relay(214), ice(-35, 40, 38), cracks(66, 64, 71), flag,
    launch(211), turn, steps(96, 97), transfer(113, 71), flag,
    swing, vault(232, 66), cascade(190, 208, 219), launch(207), flag,
    turn, steps(94, 96), spikes(130), relay(216), flag,
    ride(124, 74, 93), cracks(64, 72, 62, 70), launch(212), flag,
    turn, steps(96, 95), swing, transfer(117, 68), flag,
    ice(-35, 40, 35), spikes(127), vault(230, 74), flag,
    cascade(192, 206, 214, 220), launch(210),
  ]),
  route(14, 'Together', 'One last climb. Bring each other home!', [
    arc, cascade(188, 204, 218), launch(207), relay(215), flag,
    turn, steps(95, 97), transfer(114, 72), launch(209), flag,
    cracks(70, 62, 74, 68), apex, vault(229, 75), cascade(199, 220), flag,
    turn, steps(96, 95, 94), ride(87, 109, 143), launch(211), flag,
    ice(36, 41, 40), relay(216), launch(208), turn, flag,
    steps(95, 96), cracks(68, 71, 69, 67), launch(209), flag,
    transfer(112, 72), cascade(193, 207, 219), turn, flag,
    steps(94, 97), high, vault(230, 73), relay(218), flag,
    ride(0, 124, 147), launch(209), launch(212), flag,
    cascade(193, 201, 210, 223), launch(212),
  ], 66),
]
