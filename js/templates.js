/* JB Measure ready-made measurements, taken from everyday work.
   Each template gives the quantity, the formula and the inputs with example readings and Type B sources.
   The numbers are realistic examples, for the user to replace with their own.
   Type B source: [name, dist, a, extra]  dist: rect, tri, u, norm (a = U, extra = k), std (a = u); extra may also be {pct: true}
   plain: an extra plain-language line for the result. Placeholders: {y} {lo} {hi} {U} {unit} (rounded as in the result),
   {hiUp} {loDown} (whole numbers), {=expr|dp} (a formula in y, lo, hi, U and the input symbols, shown with dp decimals). */
(function (root) {
  'use strict';

  root.MLTemplates = [
    {
      id: 'gold', title: 'Is the gold scale accurate?', mark: '⚖',
      blurb: 'Weigh a certified 20 g weight ten times on a jewellery scale and check its error against the legal limit.',
      out: { sym: 'E', name: 'Error of the scale at 20 g', unit: 'mg' }, formula: '(R - m_s)*1000', spec: [-10, 10],
      plain: 'A positive error means the scale shows more than the true mass. For a jewellery scale with a 10 mg verification interval, the error allowed in use at this load is ±10 mg (OIML R 76).',
      inputs: [
        { sym: 'R', name: 'Scale reading with the 20 g weight on it', unit: 'g',
          readings: '20.004 20.005 20.003 20.005 20.004 20.006 20.004 20.005 20.003 20.004',
          B: [['Display resolution 0.001 g', 'rect', 0.0005]] },
        { sym: 'm_s', name: 'Certified mass of the 20 g standard weight', unit: 'g', value: 20.00002,
          B: [['Calibration certificate, U = 0.03 mg (k = 2)', 'norm', 0.00003, 2], ['Possible change since calibration (class F1 limit ±0.08 mg)', 'rect', 0.00008]] }
      ]
    },
    {
      id: 'tiles', title: 'How many floor tiles to buy', mark: '▦',
      blurb: 'Room length and width by measuring tape, tile size and a wastage allowance, to the number of tiles.',
      out: { sym: 'N', name: 'Number of tiles needed', unit: 'tiles' }, formula: 'L*W/a^2*(1 + w/100)',
      plain: 'To be safe, buy {hiUp} tiles. This already includes the {=w|0}% allowance for cutting and breakage.',
      inputs: [
        { sym: 'L', name: 'Length of the room', unit: 'm', readings: '4.27 4.26 4.28 4.27 4.29',
          B: [['Tape least count 1 mm', 'rect', 0.0005], ['Tape accuracy (class II, about ±1.2 mm over 4 m)', 'rect', 0.0012], ['Walls not perfectly straight or square', 'rect', 0.01]] },
        { sym: 'W', name: 'Width of the room', unit: 'm', readings: '3.66 3.65 3.67 3.66 3.64',
          B: [['Tape least count 1 mm', 'rect', 0.0005], ['Tape accuracy (class II, about ±1.1 mm over 4 m)', 'rect', 0.0011], ['Walls not perfectly straight or square', 'rect', 0.01]] },
        { sym: 'a', name: 'Side of one square tile (600 × 600 mm)', unit: 'm', value: 0.600,
          B: [['Tile size tolerance ±1 mm', 'rect', 0.001]] },
        { sym: 'w', name: 'Wastage allowance for cutting and breakage', unit: '%', value: 10, B: [] }
      ]
    },
    {
      id: 'flow', title: 'Water flow from a tap or pump', mark: '≋',
      blurb: 'Time how long a 15 litre bucket takes to fill, for a tap, motor pump or borewell.',
      out: { sym: 'Q', name: 'Flow rate', unit: 'L/min' }, formula: 'V/t*60',
      plain: 'At this rate a 1000 litre overhead tank fills in about {=1000/y|0} minutes.',
      inputs: [
        { sym: 'V', name: 'Volume of the bucket (marked 15 L)', unit: 'L', value: 15,
          B: [['Bucket’s marked volume (±2%)', 'rect', 0.3], ['Judging when the water reaches the mark', 'rect', 0.2]] },
        { sym: 't', name: 'Time to fill the bucket', unit: 's', readings: '41.2 40.6 41.8 40.9 41.5',
          B: [['Starting and stopping the stopwatch by hand', 'rect', 0.2], ['Stopwatch resolution 0.01 s', 'rect', 0.005]] }
      ]
    },
    {
      id: 'bill', title: 'Check an electricity bill', mark: '₹',
      blurb: 'Meter readings, the meter’s accuracy class and the tariff, to what the bill should be.',
      out: { sym: 'B', name: 'Bill amount', unit: 'rupees' }, formula: '(R_2 - R_1)*(1 + e_m/100)*r + F',
      plain: 'If the bill you got is much more than ₹{hi}, ask the electricity office to check the meter.',
      inputs: [
        { sym: 'R_1', name: 'Previous meter reading', unit: 'kWh', value: 12345, B: [['Meter shows whole units', 'rect', 0.5]] },
        { sym: 'R_2', name: 'Present meter reading', unit: 'kWh', value: 12687, B: [['Meter shows whole units', 'rect', 0.5]] },
        { sym: 'e_m', name: 'Error of the energy meter', unit: '%', value: 0, B: [['Class 1.0 meter, allowed error ±1%', 'rect', 1]] },
        { sym: 'r', name: 'Average rate per unit (from the tariff)', unit: 'rupees per kWh', value: 6.40, B: [] },
        { sym: 'F', name: 'Fixed charge and meter rent', unit: 'rupees', value: 110, B: [] }
      ]
    },
    {
      id: 'cube', title: 'Concrete cube strength', mark: '▣',
      blurb: 'Crushing load and cube size from a 28-day site test, checked against the M25 grade.',
      out: { sym: 'f', name: 'Compressive strength of the cube', unit: 'N/mm²' }, formula: 'P*1000/(a*b)', spec: [25, null],
      plain: 'IS 456 accepts concrete on the average of a set of cubes, so test the other cubes from the same pour too.',
      inputs: [
        { sym: 'P', name: 'Crushing load from the testing machine', unit: 'kN', value: 742,
          B: [['Testing machine accuracy, class 1 (±1% of reading)', 'rect', 1, { pct: true }], ['Load display resolution 1 kN', 'rect', 0.5]] },
        { sym: 'a', name: 'Side of the cube, first direction', unit: 'mm', readings: '150.2 150.0 150.1',
          B: [['Vernier caliper least count 0.02 mm', 'rect', 0.01], ['Caliper accuracy ±0.03 mm', 'rect', 0.03]] },
        { sym: 'b', name: 'Side of the cube, second direction', unit: 'mm', readings: '149.9 150.1 150.0',
          B: [['Vernier caliper least count 0.02 mm', 'rect', 0.01], ['Caliper accuracy ±0.03 mm', 'rect', 0.03]] }
      ]
    },
    {
      id: 'speed', title: 'Was the vehicle speeding?', mark: '⏱',
      blurb: 'Time a vehicle between two marks 50 m apart and compare its speed with a 60 km/h limit.',
      out: { sym: 'v', name: 'Speed of the vehicle', unit: 'km/h' }, formula: 'd/t*3.6', spec: [null, 60],
      plain: 'Hand timing is the biggest source of doubt here. Timing over a longer distance would narrow the range.',
      inputs: [
        { sym: 'd', name: 'Distance between the two marks', unit: 'm', value: 50.0,
          B: [['Measuring tape over 50 m', 'rect', 0.05], ['Judging when the vehicle passes each mark', 'rect', 0.3]] },
        { sym: 't', name: 'Time taken between the marks', unit: 's', value: 2.58,
          B: [['Reaction time when starting the stopwatch', 'rect', 0.1], ['Reaction time when stopping the stopwatch', 'rect', 0.1], ['Stopwatch resolution 0.01 s', 'rect', 0.005]] }
      ]
    },
    {
      id: 'custom', title: 'Your own measurement', mark: '+',
      blurb: 'Start with a blank formula and add your own inputs.',
      out: { sym: 'y', name: 'Result', unit: '' }, formula: 'x', inputs: [{ sym: 'x', name: '', unit: '', readings: '', B: [] }]
    }
  ];
})(typeof self !== 'undefined' ? self : this);
