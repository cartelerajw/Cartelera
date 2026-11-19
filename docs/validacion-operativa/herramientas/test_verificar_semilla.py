"""Regresiones del procedimiento, sin conexiones ni cuentas reales."""
import unittest
from verificar_semilla import valor_comparable, filas_comparables


class ComparacionTemporalTests(unittest.TestCase):
    def test_mismo_instante_con_zonas_distintas(self):
        self.assertEqual(valor_comparable('2026-10-20 22:34:09.898846-03', 'timestamp with time zone'),
                         valor_comparable('2026-10-21 01:34:09.898846+00', 'timestamp with time zone'))

    def test_instantes_distintos_no_se_ocultan(self):
        self.assertNotEqual(valor_comparable('2026-10-21 01:34:09+00', 'timestamp with time zone'),
                            valor_comparable('2026-10-21 01:34:10+00', 'timestamp with time zone'))

    def test_microsegundo_distinto(self):
        self.assertNotEqual(valor_comparable('2026-10-21 01:34:09.000001+00', 'timestamp with time zone'),
                            valor_comparable('2026-10-21 01:34:09.000002+00', 'timestamp with time zone'))

    def test_null_sigue_siendo_null_y_no_un_valor(self):
        self.assertEqual(valor_comparable(r'\N', 'timestamp with time zone'), ('null',))
        self.assertNotEqual(valor_comparable(r'\N', 'text'), valor_comparable(r'\\N', 'text'))
        self.assertNotEqual(valor_comparable(r'\N', 'timestamp with time zone'),
                            valor_comparable('2026-10-21 00:00:00+00', 'timestamp with time zone'))

    def test_autenticacion_y_permisos_se_comparan_estrictamente(self):
        for anterior, nuevo in [('hash_ficticio_A', 'hash_ficticio_B'), ('t', 'f'), ('69', '70')]:
            self.assertNotEqual(filas_comparables([[anterior]], ['text']),
                                filas_comparables([[nuevo]], ['text']))

    def test_fechas_de_autenticacion_realmente_distintas(self):
        tipos = ['text', 'timestamp with time zone']
        self.assertNotEqual(filas_comparables([['hash_ficticio', r'\N']], tipos),
                            filas_comparables([['hash_ficticio', '2026-10-21 00:00:00+00']], tipos))

    def test_orden_no_importa_pero_duplicados_si(self):
        self.assertEqual(filas_comparables([['1'], ['2']], ['integer']),
                         filas_comparables([['2'], ['1']], ['integer']))
        self.assertNotEqual(filas_comparables([['1']], ['integer']),
                            filas_comparables([['1'], ['1']], ['integer']))

    def test_no_inventa_zona_para_timestamp_local(self):
        self.assertNotEqual(valor_comparable('2026-10-20 22:34:09', 'timestamp without time zone'),
                            valor_comparable('2026-10-21 01:34:09', 'timestamp without time zone'))
        with self.assertRaises(ValueError):
            valor_comparable('2026-10-21 01:34:09', 'timestamp with time zone')


if __name__ == '__main__':
    unittest.main()
