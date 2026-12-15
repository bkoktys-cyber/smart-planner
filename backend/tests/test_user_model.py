from app.models import User


def test_email_mutator_normalizes_email():
    user = User(email="  Demo@USPEYU.by ")
    assert user.email == "demo@uspeyu.by"