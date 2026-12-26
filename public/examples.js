// Two made-up reports for trying the tool. Written for this page, not taken from a student.
(function (root) {
  const weak = `Pendulum lab

Aim: To find how the length of a pendulum changes its period.

Method
We tied a weight to a string and hung it from a stand. We let it swing and timed it with a phone. We did this for four lengths and wrote down the times.

Results
Length\tTime for 10 swings\tPeriod
20\t9.1\t0.91
40\t12.8\t1.28
60\t15.4\t1.5
80\t18\t1.80

The longest pendulum was the slowest.

Errors
There was some human error in the timing.

Conclusion
The experiment went well and we learned a lot about physics.`;
  const strong = `Measuring g with a pendulum

Aim
To determine how the length of a pendulum affects its period, and to use this to calculate the acceleration due to gravity, g.

Hypothesis
A longer pendulum has a longer period, because T = 2π√(L/g).

Method
1. A 50 g brass bob was hung from a clamp stand on a thin string.
2. The length was measured from the clamp to the middle of the bob with a ruler, to the nearest 0.001 m.
3. The bob was pulled aside by less than 10° and released.
4. The time for 10 swings was measured with a stopwatch and divided by 10.
5. Each length was repeated three times and the mean was taken.
The bob, the string and the release angle were kept constant. Only the length was changed.

Results
Table 1: mean period for each length
Length (m)\tTime for 10 swings (s)\tPeriod (s)\tPeriod squared (s²)
0.200\t9.05\t0.905\t0.819
0.400\t12.74\t1.274\t1.623
0.600\t15.61\t1.561\t2.437
0.800\t18.02\t1.802\t3.247
Figure 1 plots period squared against length. The points lie on a straight line.

Calculations
T² = 4π²L / g, so g = 4π²L / T²
For L = 0.800 m: g = 4 × 9.870 × 0.800 / 3.247 = 9.73 m/s²

Errors
The uncertainty in each timing is ± 0.2 s, mostly from reaction time. Starting the stopwatch late makes the period too short, which makes g too large. Timing 20 swings instead of 10 would halve this error. The length has an uncertainty of ± 0.002 m.

Conclusion
The period of the pendulum increases with its length, and period squared is proportional to length, as predicted. The acceleration due to gravity from this experiment is 9.73 m/s², which is 0.8% lower than the accepted value of 9.81 m/s².`;
  const api = { weak, strong };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LabExamples = api;
})(typeof self !== 'undefined' ? self : this);
