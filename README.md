# MeasureLab

Every measurement has an uncertainty. MeasureLab works it out properly: enter the readings and the formula, and it builds the uncertainty budget the way the GUM sets it out, propagates it through the formula, checks it with Monte Carlo simulation, and states the result the way a calibration certificate does. It runs entirely in the browser: no server, no database, no sign-in. Measurements are saved on the device (browser storage) and can be saved to and opened from a file.

## What it does

- Model: type the formula with + − * / ^, brackets, pi and the usual functions (sqrt, exp, ln, log, abs, sin, cos, tan and their inverses, sinh, cosh, tanh, and sind, cosd, tand for degrees). Every other name becomes an input. The formula is shown as mathematics as you type, with plain-language error messages.
- Type A evaluation: repeated readings give the mean, the standard deviation s, the standard uncertainty of the mean s/√n and n − 1 degrees of freedom, with a dot plot and Grubbs' test for a possible outlier (never removed by itself).
- Type B evaluation: resolution, calibration certificates, tolerances and other sources, with rectangular, triangular, U-shaped or normal distributions, or a standard uncertainty given directly. A source can be in the input's unit or a percentage of its value, and can carry its own degrees of freedom.
- Uncertainty budget: sensitivity coefficients from symbolic derivatives of the formula (checked against numerical ones), contributions, shares of the variance, the combined standard uncertainty, Welch–Satterthwaite effective degrees of freedom, the coverage factor k from the t-distribution (or the normal distribution) and the expanded uncertainty U. Coverage probability 68.27%, 90%, 95%, 95.45%, 99% or 99.73%.
- Correlated inputs: correlation coefficients entered by hand or worked out from readings taken in sets, used in the law of propagation of uncertainty. For ν_eff, correlated inputs count as one term (as in GUM example H.2).
- Result stated to two (or one) significant digits of the uncertainty with the value rounded to match, the full reporting statement and the short form 9.781(12).
- Monte Carlo propagation (GUM Supplement 1): 10,000 to 1,000,000 trials; repeated readings drawn from a t-distribution, Type B sources from their own distributions, correlated inputs from a multivariate t or joint normal distribution. Gives the mean, standard uncertainty, probabilistically symmetric and shortest coverage intervals, a histogram against the GUM distribution, the Supplement 1 section 8 check of the GUM result and the numerical accuracy of the simulation. Seeded, so the same settings give the same answer.
- Specification limits: probability of conformance (JCGM 106) and the ILAC G8 decision (pass, conditional pass, conditional fail, fail).
- Everyday templates: is the gold scale accurate (jewellery scale against a certified 20 g weight), how many floor tiles to buy, water flow from a tap or pump, checking an electricity bill, concrete cube strength (M25), was the vehicle speeding, and a blank measurement.
- Every result also comes in plain words: the likely range, the decision against any limit, and a practical line such as how many tiles to buy.
- Report as a single web page to download, or print and save as PDF. Budget as a CSV file for spreadsheets.
- Installs as an app on phones and computers and works offline. Light and dark themes.

## Files

- `index.html` the page
- `js/expr.js` reads the formula, works out its derivatives and shows it as mathematics
- `js/methods.js` all uncertainty maths (no page code; can be tested on its own with Node)
- `js/app.js` screens, saving, reports
- `js/charts.js` dot plot and Monte Carlo histogram (plain SVG, no chart library)
- `js/templates.js` the ready-made templates
- `css/app.css`, `css/report.css` styles
- `sw.js` offline support; `manifest.webmanifest` and `icons/` for installing

## Putting it on GitHub Pages

1. Create a repository and upload everything in this folder, keeping the folders as they are. Include the empty `.nojekyll` file.
2. In the repository's Settings, open Pages, choose "Deploy from a branch", pick the main branch and the root folder, and save.
3. After a minute the app is live at `https://<your-user-name>.github.io/<repository-name>/`.

It also works from a sub-folder of an existing site.

## After changing any file

Open `sw.js` and change `VERSION` (for example from `v1` to `v2`). Installed copies then pick up the new files the next time they open with internet.

## References

- JCGM 100:2008, Evaluation of measurement data: Guide to the expression of uncertainty in measurement (GUM)
- JCGM 101:2008, Supplement 1 to the GUM: Propagation of distributions using a Monte Carlo method
- JCGM 106:2012, The role of measurement uncertainty in conformity assessment
- EA-4/02 M:2022, Evaluation of the uncertainty of measurement in calibration
- ILAC G8:09/2019, Guidelines on decision rules and statements of conformity
- OIML R 76-1:2006, Non-automatic weighing instruments (maximum permissible errors)
- IS 456:2000 and IS 516, plain and reinforced concrete; testing compressive strength
