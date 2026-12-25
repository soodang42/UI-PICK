"""Compare learned geometry across Python floating-point summation implementations."""


def assert_fit(case, actual, expected):
    case.assertEqual(set(actual), set(expected))
    case.assertEqual(actual['n'], expected['n'])
    case.assertEqual(len(actual['lower']), len(expected['lower']))
    for index, (row, reference) in enumerate(zip(
            [actual['mean'], *actual['lower']], [expected['mean'], *expected['lower']])):
        case.assertEqual(len(row), len(reference))
        for column, (value, target) in enumerate(zip(row, reference)):
            # Observed maximum difference for sequential vs compensated sum is 1.43e-14.
            case.assertAlmostEqual(value, target, delta=1e-12,
                                   msg=f'fit row {index} (0 = mean), column {column}')
