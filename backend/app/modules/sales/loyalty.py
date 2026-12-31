"""The loyalty card: after N visits of a service for the same subject, the next one gets a discount.

The count is never stored. It is worked out from the service lines each time, so reopening, cancelling or crediting an
order corrects the card by itself. Nothing here knows what a subject is (a horse is one only to the Equine module).
"""

import uuid
from collections.abc import Sequence
from dataclasses import dataclass


@dataclass(frozen=True)
class Visit:
    line_id: uuid.UUID
    completed: bool
    rewarded: bool = False  # a completed line that carries the reward
    held: bool = False  # a person asked for the reward to wait (an overdue invoice)
    hand_priced: bool = False  # an old typed-price line: gives a stamp, never takes the reward


@dataclass(frozen=True)
class Plan:
    rewards: frozenset[uuid.UUID]  # OPEN lines that get the reward
    stamps: int  # permanent stamps (completed visits only), 0..needed


def plan(needed: int, start: int, visits: Sequence[Visit]) -> Plan:
    """`visits` in counting order: the completed ones first, then the open ones."""
    stamps = permanent = min(start, needed)
    rewards = set()
    for visit in visits:
        if visit.completed:
            reward = visit.rewarded
        else:
            reward = stamps >= needed and not visit.held and not visit.hand_priced
            if reward:
                rewards.add(visit.line_id)
        stamps = 0 if reward else min(stamps + 1, needed)
        if visit.completed:
            permanent = stamps
    return Plan(frozenset(rewards), permanent)
