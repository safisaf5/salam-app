"""Mots d'un passage pour imam.recited, qui essaie de le couper là où le récitant s'est arrêté.

Une tranche [a:b] de cette liste est un souffle : ses mots sont écrits comme on les dit quand on commence et finit là. La
liste elle-même garde les mots tels quels : prendre [:] pour le passage dit d'un seul souffle."""
from __future__ import annotations


class Souffles(list):
    def __getitem__(self, i):
        x = super().__getitem__(i)
        if isinstance(i, slice) and x and x[-1].endswith("نۢ"):
            # « مِنۢ » en fin de souffle se dit « min » : le petit mim (iqlab) demande le ب du mot suivant
            x[-1] = x[-1][:-1] + "ْ"
        return x
