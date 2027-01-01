"""The loyalty card's counting rule, on its own: which visits get the reward, and how many stamps are on the card."""

import uuid

from app.modules.sales.loyalty import Plan, Visit, plan


def v(n: int, **kwargs) -> Visit:
    kwargs.setdefault("completed", False)
    return Visit(line_id=uuid.UUID(int=n), **kwargs)


def test_the_owners_example():  # 4 stamps, three open lines: the third is the 7th visit
    assert plan(6, 4, [v(1), v(2), v(3)]).rewards == {v(3).line_id}


def test_the_count_restarts_after_the_reward():
    visits = [v(n) for n in range(1, 15)]
    assert plan(6, 0, visits).rewards == {v(7).line_id, v(14).line_id}


def test_a_completed_reward_is_used():
    done = [v(1, completed=True, rewarded=True), v(2, completed=True)]
    assert plan(6, 6, done) == Plan(frozenset(), 1)


def test_a_held_line_passes_the_reward_to_the_next():
    assert plan(6, 6, [v(1, held=True), v(2)]).rewards == {v(2).line_id}


def test_a_hand_priced_line_never_takes_it():
    assert plan(6, 6, [v(1, hand_priced=True), v(2)]).rewards == {v(2).line_id}


def test_open_lines_give_no_permanent_stamps():
    assert plan(6, 2, [v(1, completed=True), v(2), v(3)]).stamps == 3


def test_a_lowered_rule_rewards_the_next_visit():
    assert plan(5, 0, [v(n, completed=True) for n in range(1, 6)] + [v(9)]).rewards == {v(9).line_id}
