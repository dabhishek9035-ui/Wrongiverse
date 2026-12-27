import math
import pytest
from fastapi.testclient import TestClient
from api import main as lab

client=TestClient(lab.app)

@pytest.fixture(autouse=True)
def offline(monkeypatch,tmp_path):
    monkeypatch.delenv("OPENAI_API_KEY",raising=False)
    monkeypatch.setattr(lab,"DB",tmp_path/"tests.sqlite")

def test_vacuum():
    s=lab.Setup(mass=(1,2),exponent=1)
    assert lab.times(s,'mass')==pytest.approx([2.02,1.43],abs=.005)
    assert lab.times(s,'drag')==pytest.approx([2.02,2.02],abs=.005)

def test_air():
    s=lab.Setup(air=True)
    a,b=lab.times(s,'drag')
    assert a>b>math.sqrt(40/9.81)

def test_inputs():
    for text,law in [('Larger balls fall faster','size'),('Heavy objects fall first','mass'),('Objects fall together in vacuum','drag')]:
        assert client.post('/universes/generate',json={'text':text}).json()['setup']['law']==law
    assert 'question' in lab.generate(lab.Belief(text='Where is Mars?'))

def test_ranking_and_retries():
    s=lab.Setup()
    t=dict(id='a'*36,setup=s.model_dump(),choice=2,reason='vacuum',observed=lab.times(s,'drag'),prior=[.2]*5)
    send=lambda: client.post('/predictions',json=t)
    result=send().json()
    assert result==send().json() and result['next'][0]>0
    assert result['posterior'][0]<result['posterior'][3]
    t['choice']=1
    assert send().status_code==409
    t['observed']=[.01,1]
    assert send().status_code==409
    t['setup']['radius']=[0,1]
    assert send().status_code==422
