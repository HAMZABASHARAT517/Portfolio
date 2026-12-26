// Carbon equivalent of a steel, from its mill certificate.
// Build: dart compile js -O2 carbon.dart -o ../../js/carbon.js
import 'dart:js_interop';

@JS('carbonEquivalent')
external set _carbonEquivalent(JSFunction f);

@JS('steelGroup')
external set _steelGroup(JSFunction f);

/// The IIW formula, with every element in percent by weight.
double equivalent(double c, double mn, double cr, double mo, double v, double ni, double cu) =>
    c + mn / 6 + (cr + mo + v) / 5 + (ni + cu) / 15;

/// 0 = usually welds without preheat, 1 = plan for preheat, 2 = strict control.
int group(double ce) => ce < 0.40 ? 0 : ce <= 0.60 ? 1 : 2;

void main() {
  _carbonEquivalent = equivalent.toJS;
  _steelGroup = group.toJS;
}
