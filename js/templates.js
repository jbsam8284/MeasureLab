/* MeasureLab ready-made measurements.
   Each template gives the quantity, the formula and the inputs with example readings and Type B sources.
   The numbers are examples, for the user to replace with their own.
   Type B source: [name, dist, a, extra]  dist: rect, tri, u, norm (a = U, extra = k), std (a = u); extra may also be {pct: true} */
(function (root) {
  'use strict';

  root.MLTemplates = [
    {
      id: 'wire', title: 'Diameter of a wire', mark: '⌀',
      blurb: 'Screw gauge readings, zero error, least count and the gauge’s own error.',
      out: { sym: 'd', name: 'Diameter of the wire', unit: 'mm' }, formula: 'r - z',
      inputs: [
        { sym: 'r', name: 'Screw gauge reading', unit: 'mm', readings: '0.512 0.515 0.509 0.514 0.511 0.517 0.513 0.510 0.516 0.512',
          B: [['Least count 0.01 mm (reading resolution)', 'rect', 0.005], ['Error of the screw gauge (maker’s limit ±4 µm)', 'rect', 0.004]] },
        { sym: 'z', name: 'Zero error', unit: 'mm', value: 0.003, B: [['Reading the zero (least count 0.01 mm)', 'rect', 0.005]] }
      ]
    },
    {
      id: 'pendulum', title: 'Simple pendulum, g', mark: 'g',
      blurb: 'Length by metre scale, bob diameter by vernier, time for 20 oscillations by stopwatch.',
      out: { sym: 'g', name: 'Acceleration due to gravity', unit: 'm/s²' }, formula: '4*pi^2*(l + d/2)/100/(t/20)^2',
      inputs: [
        { sym: 'l', name: 'Length of the thread (to the top of the bob)', unit: 'cm', value: 97.50,
          B: [['Metre scale, least count 0.1 cm', 'rect', 0.05], ['Locating the point of suspension', 'rect', 0.1]] },
        { sym: 'd', name: 'Diameter of the bob', unit: 'cm', readings: '2.52 2.54 2.51 2.53 2.52', B: [['Vernier caliper, least count 0.01 cm', 'rect', 0.005]] },
        { sym: 't', name: 'Time for 20 oscillations', unit: 's', readings: '39.87 40.00 39.93 39.84 39.97 39.90 40.06 39.91 39.95 39.88',
          B: [['Stopwatch resolution 0.01 s', 'rect', 0.005]] }
      ]
    },
    {
      id: 'ohm', title: 'Resistance from V and I', mark: 'Ω',
      blurb: 'Ohm’s law with two digital meters, their accuracy specifications and a tolerance check.',
      out: { sym: 'R', name: 'Resistance', unit: 'Ω' }, formula: 'V/I*1000', spec: [465.5, 514.5],
      inputs: [
        { sym: 'V', name: 'Voltage across the resistor', unit: 'V', readings: '4.982 4.987 4.979 4.985 4.983',
          B: [['Voltmeter accuracy ±0.5% of reading', 'rect', 0.5, { pct: true }], ['Voltmeter resolution 0.001 V', 'rect', 0.0005]] },
        { sym: 'I', name: 'Current through the resistor', unit: 'mA', readings: '10.12 10.15 10.11 10.14 10.13',
          B: [['Ammeter accuracy ±0.8% of reading', 'rect', 0.8, { pct: true }], ['Ammeter resolution 0.01 mA', 'rect', 0.005]] }
      ]
    },
    {
      id: 'density', title: 'Density of a solid', mark: 'ρ',
      blurb: 'A metal cylinder: mass on a balance with a calibration certificate, size by vernier caliper.',
      out: { sym: 'ρ', name: 'Density of the cylinder', unit: 'g/cm³' }, formula: 'm/(pi*D^2*h/4)*1000',
      inputs: [
        { sym: 'm', name: 'Mass', unit: 'g', value: 27.352,
          B: [['Balance calibration certificate (U = 0.004 g, k = 2)', 'norm', 0.004, 2], ['Balance resolution 0.001 g', 'rect', 0.0005]] },
        { sym: 'D', name: 'Diameter', unit: 'mm', readings: '12.70 12.72 12.68 12.70 12.74 12.70', B: [['Vernier caliper, least count 0.02 mm', 'rect', 0.01]] },
        { sym: 'h', name: 'Height', unit: 'mm', readings: '25.40 25.38 25.42 25.40 25.44', B: [['Vernier caliper, least count 0.02 mm', 'rect', 0.01]] }
      ]
    },
    {
      id: 'weight', title: 'Calibration of a weight', mark: '⚖',
      blurb: 'A 10 kg weight compared with a reference weight (the worked example in EA-4/02).',
      out: { sym: 'm_X', name: 'Conventional mass of the weight', unit: 'g' }, formula: 'm_S + (δm_D + δm + δm_C + δm_B)/1000',
      inputs: [
        { sym: 'm_S', name: 'Mass of the reference weight', unit: 'g', value: 10000.005, B: [['Calibration certificate (U = 45 mg, k = 2)', 'norm', 0.045, 2]] },
        { sym: 'δm_D', name: 'Drift of the reference since its calibration', unit: 'mg', value: 0, B: [['Drift, from earlier calibrations (±15 mg)', 'rect', 15]] },
        { sym: 'δm', name: 'Observed difference (mean of 3 comparisons)', unit: 'mg', value: 20, B: [['Repeatability: pooled standard deviation 25 mg, mean of 3', 'std', 14.4]] },
        { sym: 'δm_C', name: 'Comparator correction', unit: 'mg', value: 0, B: [['Eccentricity and magnetic effects (±10 mg)', 'rect', 10]] },
        { sym: 'δm_B', name: 'Air buoyancy correction', unit: 'mg', value: 0, B: [['Air buoyancy (±10 mg)', 'rect', 10]] }
      ]
    },
    {
      id: 'impedance', title: 'Resistance with correlated readings', mark: '∿',
      blurb: 'Voltage, current and phase read together, so they are correlated (the worked example in the GUM, H.2).',
      out: { sym: 'R', name: 'Resistance (real part of the impedance)', unit: 'Ω' }, formula: 'V/I*cos(φ)*1000', level: 0.95, corrFromReadings: true,
      inputs: [
        { sym: 'V', name: 'Voltage amplitude', unit: 'V', readings: '5.007 4.994 5.005 4.990 4.999', B: [] },
        { sym: 'I', name: 'Current amplitude', unit: 'mA', readings: '19.663 19.639 19.640 19.685 19.678', B: [] },
        { sym: 'φ', name: 'Phase difference', unit: 'rad', readings: '1.0456 1.0438 1.0468 1.0428 1.0433', B: [] }
      ]
    },
    {
      id: 'custom', title: 'Your own measurement', mark: '+',
      blurb: 'Start with a blank formula and add your own inputs.',
      out: { sym: 'y', name: 'Result', unit: '' }, formula: 'x', inputs: [{ sym: 'x', name: '', unit: '', readings: '', B: [] }]
    }
  ];
})(typeof self !== 'undefined' ? self : this);
