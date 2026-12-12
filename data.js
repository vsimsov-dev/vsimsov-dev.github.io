// 내장 시나리오: 폴리머(PP) 연구자의 해외 출장 상황 중심
// key = 문장 안에서 그대로 재사용할 수 있는 핵심 표현 (en 안에 그대로 포함되어야 함)
window.BUILTIN_SCENARIOS = [
  {
    id: "travel", icon: "✈️", title: "출장 이동·호텔",
    sentences: [
      { en: "Excuse me, where can I find the baggage claim?", ko: "실례합니다, 수하물 찾는 곳이 어디인가요?", key: "where can I find" },
      { en: "I'm here for a business trip, and I'll be staying for five days.", ko: "출장으로 왔고, 5일 동안 머물 예정입니다.", key: "I'll be staying for" },
      { en: "I have a reservation under the name Shim.", ko: "심이라는 이름으로 예약했어요.", key: "I have a reservation under" },
      { en: "Could I get a late check-out, please?", ko: "늦은 체크아웃이 가능할까요?", key: "Could I get" },
      { en: "Is breakfast included in the room rate?", ko: "조식은 객실 요금에 포함되어 있나요?", key: "included in the room rate" },
      { en: "How long does it take to get to the city center by taxi?", ko: "택시로 시내까지 얼마나 걸리나요?", key: "How long does it take to" },
      { en: "Could you call me a taxi to the research center at eight tomorrow morning?", ko: "내일 아침 8시에 연구소로 가는 택시를 불러주시겠어요?", key: "Could you call me a taxi" },
      { en: "The Wi-Fi in my room doesn't seem to be working. Could you check it?", ko: "방 와이파이가 안 되는 것 같아요. 확인해 주시겠어요?", key: "doesn't seem to be working" }
    ]
  },
  {
    id: "smalltalk", icon: "🤝", title: "인사·자기소개·스몰토크",
    sentences: [
      { en: "Nice to meet you. I'm Soyoung, a polymer researcher from Korea.", ko: "만나서 반갑습니다. 한국에서 온 폴리머 연구원 소영입니다.", key: "a polymer researcher from Korea" },
      { en: "I work on polypropylene, mainly for film applications.", ko: "저는 주로 필름 용도의 폴리프로필렌을 연구합니다.", key: "I work on" },
      { en: "How was your flight? Did you manage to get some sleep?", ko: "비행은 어땠어요? 잠은 좀 주무셨나요?", key: "Did you manage to" },
      { en: "This is my first time visiting your country.", ko: "이 나라는 처음 방문하는 거예요.", key: "This is my first time visiting" },
      { en: "I've been working in this field for about ten years.", ko: "이 분야에서 10년 정도 일해 왔습니다.", key: "I've been working in this field for" },
      { en: "What does your team focus on these days?", ko: "요즘 팀에서는 어떤 걸 중점적으로 하고 있나요?", key: "What does your team focus on" },
      { en: "It's a pleasure to finally meet you in person.", ko: "드디어 직접 뵙게 되어 기쁩니다.", key: "finally meet you in person" },
      { en: "Let's stay in touch. I'll send you an email next week.", ko: "계속 연락해요. 다음 주에 이메일 보낼게요.", key: "Let's stay in touch" }
    ]
  },
  {
    id: "repair", icon: "🔁", title: "못 알아들었을 때 (필수)",
    sentences: [
      { en: "Sorry, could you say that again more slowly?", ko: "죄송하지만, 좀 더 천천히 다시 말씀해 주시겠어요?", key: "could you say that again" },
      { en: "I didn't quite catch that. Could you repeat the last part?", ko: "잘 못 알아들었어요. 마지막 부분을 다시 말씀해 주시겠어요?", key: "I didn't quite catch that" },
      { en: "Do you mean that the sample was already tested?", ko: "샘플이 이미 시험되었다는 뜻인가요?", key: "Do you mean that" },
      { en: "Just to make sure I understand, you're saying the schedule has changed, right?", ko: "제가 제대로 이해했는지 확인하는 건데, 일정이 바뀌었다는 말씀이죠?", key: "Just to make sure I understand" },
      { en: "Could you spell that out for me?", ko: "철자를 하나씩 말씀해 주시겠어요?", key: "spell that out" },
      { en: "Sorry, my English isn't perfect, so please bear with me.", ko: "죄송해요, 제 영어가 완벽하지 않으니 양해 부탁드려요.", key: "bear with me" },
      { en: "What does that term mean in this context?", ko: "그 용어는 이 맥락에서 무슨 뜻인가요?", key: "mean in this context" },
      { en: "Let me rephrase that. What I'm trying to say is that the cost is too high.", ko: "다시 말해 볼게요. 제가 하려는 말은 비용이 너무 높다는 거예요.", key: "What I'm trying to say is" },
      { en: "Could you write that down for me?", ko: "그것 좀 적어 주시겠어요?", key: "write that down" }
    ]
  },
  {
    id: "conference", icon: "🎤", title: "학회·발표·Q&A",
    sentences: [
      { en: "Thank you for the interesting presentation. I have a quick question.", ko: "흥미로운 발표 감사합니다. 간단한 질문이 있습니다.", key: "I have a quick question" },
      { en: "Could you elaborate on how you controlled the crystallinity?", ko: "결정화도를 어떻게 제어했는지 자세히 설명해 주시겠어요?", key: "Could you elaborate on" },
      { en: "In this slide, I'd like to show the effect of the nucleating agent on haze.", ko: "이 슬라이드에서는 조핵제가 헤이즈에 미치는 영향을 보여드리고자 합니다.", key: "I'd like to show" },
      { en: "As you can see from the graph, the stiffness increases with the filler content.", ko: "그래프에서 보시듯이, 필러 함량이 늘수록 강성이 증가합니다.", key: "As you can see from" },
      { en: "That's a good question. Let me think about how to put it.", ko: "좋은 질문이에요. 어떻게 말씀드릴지 잠깐 생각해 볼게요.", key: "That's a good question" },
      { en: "Unfortunately, we haven't tested that condition yet.", ko: "아쉽게도 그 조건은 아직 시험해 보지 않았습니다.", key: "we haven't tested that condition yet" },
      { en: "I'd be happy to discuss this further after the session.", ko: "세션이 끝난 뒤에 더 이야기 나누면 좋겠습니다.", key: "I'd be happy to discuss this further" },
      { en: "Do you have any data on long-term stability?", ko: "장기 안정성에 대한 데이터가 있나요?", key: "Do you have any data on" }
    ]
  },
  {
    id: "lab", icon: "🏭", title: "연구소·공장 방문",
    sentences: [
      { en: "Could you show me around the pilot plant?", ko: "파일럿 플랜트를 안내해 주시겠어요?", key: "show me around" },
      { en: "What kind of catalyst system do you use for the polymerization?", ko: "중합에는 어떤 촉매 시스템을 사용하나요?", key: "What kind of catalyst system do you use" },
      { en: "The melt flow rate of this grade is around thirty grams per ten minutes.", ko: "이 그레이드의 용융지수는 10분당 약 30그램입니다.", key: "is around" },
      { en: "How do you control the molecular weight distribution?", ko: "분자량 분포는 어떻게 제어하나요?", key: "How do you control" },
      { en: "We're currently running a trial on the new extrusion coating line.", ko: "현재 새 압출 코팅 라인에서 시험 운전을 하고 있습니다.", key: "We're currently running a trial on" },
      { en: "Is it okay to take a picture of the equipment?", ko: "장비 사진을 찍어도 괜찮을까요?", key: "Is it okay to" },
      { en: "What's the typical line speed for this film?", ko: "이 필름의 일반적인 라인 속도는 어느 정도인가요?", key: "What's the typical" },
      { en: "Do you have any problems with gel formation or fish eyes?", ko: "겔 생성이나 피시아이 문제는 없나요?", key: "Do you have any problems with" },
      { en: "Could you send me the technical data sheet for this grade?", ko: "이 그레이드의 기술 자료(TDS)를 보내주시겠어요?", key: "Could you send me" }
    ]
  },
  {
    id: "meeting", icon: "📊", title: "기술 미팅·협상",
    sentences: [
      { en: "Let's go over the agenda first.", ko: "먼저 안건부터 훑어봅시다.", key: "Let's go over" },
      { en: "From our experience, increasing the cooling rate improves transparency.", ko: "저희 경험상 냉각 속도를 높이면 투명성이 좋아집니다.", key: "From our experience" },
      { en: "I see your point, but I'm not sure that would work for thin films.", ko: "말씀하신 점은 이해하지만, 얇은 필름에는 통할지 모르겠어요.", key: "I see your point, but" },
      { en: "Could we schedule a follow-up call early next week?", ko: "다음 주 초에 후속 통화 일정을 잡을 수 있을까요?", key: "Could we schedule" },
      { en: "What's your lead time for a sample of about ten kilograms?", ko: "10킬로그램 정도 샘플의 납기는 얼마나 되나요?", key: "What's your lead time for" },
      { en: "We need to reduce the cost without losing the mechanical properties.", ko: "기계적 물성은 유지하면서 비용을 줄여야 합니다.", key: "without losing" },
      { en: "I'll get back to you with the results by the end of this month.", ko: "이번 달 말까지 결과를 가지고 다시 연락드리겠습니다.", key: "I'll get back to you with" },
      { en: "Let me summarize what we agreed on today.", ko: "오늘 합의한 내용을 정리해 보겠습니다.", key: "Let me summarize" },
      { en: "I'm afraid that's beyond what we can offer at this stage.", ko: "죄송하지만 현 단계에서는 저희가 제공할 수 있는 범위를 넘어섭니다.", key: "I'm afraid that's" },
      { en: "Could you give us a rough idea of the annual volume you're considering?", ko: "검토 중이신 연간 물량이 대략 어느 정도인지 알려 주시겠어요?", key: "a rough idea of" },
      { en: "What's your minimum order quantity for this grade?", ko: "이 등급의 최소 주문 수량은 얼마인가요?", key: "minimum order quantity" },
      { en: "We'd like to start with a trial order and scale up if the results are good.", ko: "시험 주문으로 시작해서 결과가 좋으면 늘리고 싶습니다.", key: "start with a trial order" },
      { en: "Is there any room to negotiate on the price?", ko: "가격 협상의 여지가 조금이라도 있을까요?", key: "room to negotiate" },
      { en: "If you can commit to a larger volume, we could offer a better price.", ko: "더 큰 물량을 약속해 주신다면 더 나은 가격을 제시할 수 있습니다.", key: "If you can commit to" },
      { en: "Let me check with my team and get back to you.", ko: "팀과 확인해 보고 다시 연락드리겠습니다.", key: "check with my team" },
      { en: "Could you clarify what you mean by stable quality?", ko: "'안정적인 품질'이 구체적으로 무슨 뜻인지 설명해 주시겠어요?", key: "Could you clarify what you mean by" },
      { en: "Our specification requires a melt flow rate between three and four.", ko: "저희 규격은 용융지수 3에서 4 사이를 요구합니다.", key: "Our specification requires" },
      { en: "Can you guarantee consistent quality from batch to batch?", ko: "배치 간 품질의 일관성을 보증해 주실 수 있나요?", key: "from batch to batch" },
      { en: "We're open to adjusting the delivery schedule if that helps you.", ko: "그것이 도움이 된다면 납품 일정을 조정할 의향이 있습니다.", key: "We're open to" },
      { en: "That's a fair point. Let's find a middle ground.", ko: "맞는 말씀입니다. 절충안을 찾아봅시다.", key: "find a middle ground" },
      { en: "I'd like to propose a joint development project.", ko: "공동 개발 프로젝트를 제안드리고 싶습니다.", key: "I'd like to propose" },
      { en: "We can't accept those terms as they are, but we're willing to discuss.", ko: "그 조건은 그대로 받아들일 수 없지만, 논의할 의향은 있습니다.", key: "We can't accept" },
      { en: "Who will be responsible for the quality testing?", ko: "품질 시험은 누가 책임지나요?", key: "Who will be responsible for" },
      { en: "Let's put that in writing so that we're on the same page.", ko: "서로 같은 이해를 하도록 그 내용을 문서로 남깁시다.", key: "on the same page" },
      { en: "What are the payment terms you usually offer?", ko: "보통 어떤 결제 조건을 제시하시나요?", key: "payment terms" },
      { en: "Could you send us the technical data sheet and a certificate of analysis?", ko: "기술 자료와 분석 성적서를 보내 주시겠어요?", key: "technical data sheet" },
      { en: "We'd appreciate it if you could extend the deadline by a week.", ko: "마감을 일주일 연장해 주시면 감사하겠습니다.", key: "We'd appreciate it if you could" },
      { en: "To be honest, the price is higher than we expected.", ko: "솔직히 가격이 저희 예상보다 높습니다.", key: "To be honest" },
      { en: "Let's wrap up here and confirm the next steps.", ko: "여기서 마무리하고 다음 단계를 확인합시다.", key: "confirm the next steps" }
    ]
  },
  {
    id: "dinner", icon: "🍽️", title: "식사·네트워킹",
    sentences: [
      { en: "Do you have any recommendations for local food?", ko: "현지 음식 중에 추천할 만한 게 있나요?", key: "Do you have any recommendations for" },
      { en: "I'm allergic to shellfish, so I'll avoid that.", ko: "저는 갑각류 알레르기가 있어서 그건 피할게요.", key: "I'm allergic to" },
      { en: "Could we have the check, please?", ko: "계산서 부탁드립니다.", key: "Could we have the check" },
      { en: "This is on me. Please let me get it.", ko: "이번엔 제가 낼게요. 제가 계산하게 해주세요.", key: "This is on me" },
      { en: "What do you usually do on weekends?", ko: "주말에는 보통 뭘 하세요?", key: "What do you usually do" },
      { en: "I'd love to try that. It sounds delicious.", ko: "먹어 보고 싶네요. 맛있을 것 같아요.", key: "I'd love to try" },
      { en: "Thank you so much for having us. It was a wonderful evening.", ko: "초대해 주셔서 정말 감사합니다. 멋진 저녁이었어요.", key: "Thank you so much for having us" },
      { en: "I'm looking forward to working with you.", ko: "함께 일하게 되기를 기대하고 있습니다.", key: "I'm looking forward to working with you" }
    ]
  },
  {
    id: "pp-material", icon: "🧪", title: "PP 소재·물성 토론",
    sentences: [
      { en: "This grade is a random copolymer with a low melting point, which is good for heat sealing.", ko: "이 그레이드는 융점이 낮은 랜덤 공중합체라서 열접착에 유리합니다.", key: "which is good for" },
      { en: "The xylene soluble content is below two percent, so it meets the food contact requirements.", ko: "자일렌 가용분이 2퍼센트 미만이라 식품 접촉 규격을 충족합니다.", key: "meets the food contact requirements" },
      { en: "Adding a nucleating agent raises the crystallization temperature and improves clarity.", ko: "조핵제를 넣으면 결정화 온도가 올라가고 투명성이 좋아집니다.", key: "raises the crystallization temperature" },
      { en: "There is always a trade-off between stiffness and impact strength.", ko: "강성과 충격강도 사이에는 항상 트레이드오프가 있습니다.", key: "a trade-off between" },
      { en: "How does the isotacticity affect the melting behavior?", ko: "입체규칙성이 용융 거동에 어떤 영향을 주나요?", key: "How does the isotacticity affect" },
      { en: "Our target is to lower the seal initiation temperature by about ten degrees.", ko: "저희 목표는 열접착 개시 온도를 약 10도 낮추는 것입니다.", key: "Our target is to" },
      { en: "The haze went up after we increased the slip agent content.", ko: "슬립제 함량을 늘린 뒤에 헤이즈가 올라갔어요.", key: "went up after we increased" },
      { en: "Is this homopolymer suitable for biaxially oriented film?", ko: "이 호모폴리머는 2축 연신 필름에 적합한가요?", key: "Is this homopolymer suitable for" },
      { en: "The molecular weight distribution is relatively narrow, so the processing window is limited.", ko: "분자량 분포가 비교적 좁아서 가공 윈도우가 제한적입니다.", key: "the processing window is limited" }
    ]
  },
  {
    id: "process", icon: "⚙️", title: "가공·공정 이슈 논의",
    sentences: [
      { en: "We're seeing die lines on the film surface at higher line speeds.", ko: "라인 속도가 높을 때 필름 표면에 다이 라인이 보입니다.", key: "We're seeing" },
      { en: "Could the melt temperature be too low? It might cause melt fracture.", ko: "용융 온도가 너무 낮은 건 아닐까요? 멜트 프랙처가 생길 수 있어요.", key: "Could the melt temperature be too low" },
      { en: "We ran the trial at two hundred and forty degrees with the same screw speed.", ko: "같은 스크류 속도로 240도에서 시험을 했습니다.", key: "We ran the trial at" },
      { en: "The film thickness varies across the web. Do you know what might be causing it?", ko: "필름 폭 방향으로 두께 편차가 있어요. 원인이 뭔지 짐작 가시나요?", key: "what might be causing it" },
      { en: "Let's try lowering the chill roll temperature and see what happens.", ko: "칠 롤 온도를 낮춰서 어떻게 되는지 봅시다.", key: "see what happens" },
      { en: "How often do you have to change the screen pack?", ko: "스크린 팩은 얼마나 자주 교체해야 하나요?", key: "How often do you have to" },
      { en: "The neck-in gets worse when we increase the output.", ko: "생산량을 늘리면 넥인이 더 심해져요.", key: "gets worse when we" },
      { en: "We need to run a few more trials to confirm that the problem is solved.", ko: "문제가 해결됐는지 확인하려면 시험을 몇 번 더 해야 합니다.", key: "We need to run a few more trials to confirm" },
      { en: "Is the gel level within your specification?", ko: "겔 수준이 귀사 규격 안에 들어오나요?", key: "within your specification" }
    ]
  },
  {
    id: "analysis", icon: "🔬", title: "실험·분석 결과 설명",
    sentences: [
      { en: "We measured the melting point by DSC at a heating rate of ten degrees per minute.", ko: "DSC로 분당 10도의 승온 속도로 융점을 측정했습니다.", key: "We measured the melting point by DSC" },
      { en: "The results are reproducible within about two percent.", ko: "결과는 약 2퍼센트 이내로 재현됩니다.", key: "are reproducible within" },
      { en: "We followed the ISO standard for the tensile test.", ko: "인장 시험은 ISO 규격을 따랐습니다.", key: "We followed the" },
      { en: "According to the GPC data, the molecular weight dropped slightly after processing.", ko: "GPC 데이터에 따르면 가공 후 분자량이 약간 떨어졌습니다.", key: "According to the GPC data" },
      { en: "This difference is statistically significant, but it's quite small in practice.", ko: "이 차이는 통계적으로 유의하지만 실제로는 꽤 작아요.", key: "but it's quite small in practice" },
      { en: "We repeated the measurement three times to check the variation.", ko: "편차를 확인하려고 측정을 세 번 반복했습니다.", key: "We repeated the measurement" },
      { en: "The sample was annealed for one hour before testing.", ko: "시험 전에 샘플을 한 시간 동안 어닐링했습니다.", key: "before testing" },
      { en: "I'm not sure the data is enough to draw a conclusion yet.", ko: "아직 결론을 내리기에 데이터가 충분한지는 모르겠어요.", key: "enough to draw a conclusion" },
      { en: "Can you share the raw data so that we can analyze it on our side?", ko: "저희 쪽에서 분석할 수 있도록 원본 데이터를 공유해 주실 수 있나요?", key: "Can you share" }
    ]
  },
  {
    id: "discussion", icon: "💬", title: "회의 진행·의견 교환",
    sentences: [
      { en: "Shall we get started? Thank you all for joining today.", ko: "시작할까요? 오늘 참석해 주셔서 감사합니다.", key: "Shall we get started" },
      { en: "I'd like to hear your thoughts on this.", ko: "이 부분에 대한 의견을 듣고 싶습니다.", key: "I'd like to hear your thoughts on" },
      { en: "I agree with you on that point.", ko: "그 부분은 동의합니다.", key: "I agree with you on" },
      { en: "I see it a little differently. In my opinion, we should test it first.", ko: "저는 조금 다르게 봐요. 제 생각엔 먼저 시험해 봐야 합니다.", key: "I see it a little differently" },
      { en: "Sorry to interrupt, but could I add something?", ko: "말씀 중에 죄송하지만, 한 가지 덧붙여도 될까요?", key: "Sorry to interrupt, but" },
      { en: "Could you go back to the previous slide, please?", ko: "이전 슬라이드로 돌아가 주시겠어요?", key: "go back to the previous slide" },
      { en: "That's outside my area of expertise, so I'll check with my colleague.", ko: "그건 제 전문 분야가 아니라서 동료에게 확인해 볼게요.", key: "outside my area of expertise" },
      { en: "Who will be responsible for the next step?", ko: "다음 단계는 누가 담당하나요?", key: "Who will be responsible for" },
      { en: "To wrap up, we agreed to run the trial next month and share the results.", ko: "정리하자면, 다음 달에 시험을 하고 결과를 공유하기로 했습니다.", key: "To wrap up" },
      { en: "Thank you for your time. I think this was a very productive meeting.", ko: "시간 내 주셔서 감사합니다. 매우 생산적인 회의였다고 생각해요.", key: "a very productive meeting" }
    ]
  },
  {
    id: "trouble", icon: "🛠️", title: "문제 해결·클레임 대응",
    sentences: [
      { en: "We received a complaint about odor in the packaging film.", ko: "포장 필름에서 냄새가 난다는 불만이 접수됐습니다.", key: "We received a complaint about" },
      { en: "Could you tell us when the problem first occurred?", ko: "문제가 처음 언제 발생했는지 알려 주시겠어요?", key: "when the problem first occurred" },
      { en: "We're still investigating the root cause.", ko: "아직 근본 원인을 조사하고 있습니다.", key: "the root cause" },
      { en: "Do you have a retained sample from the same lot?", ko: "같은 로트의 보관 샘플이 있나요?", key: "Do you have a retained sample" },
      { en: "As a corrective action, we will tighten the incoming inspection.", ko: "시정 조치로 입고 검사를 강화하겠습니다.", key: "As a corrective action" },
      { en: "We'd like to avoid any delay in your production schedule.", ko: "귀사 생산 일정에 차질이 없도록 하고 싶습니다.", key: "We'd like to avoid any delay in" },
      { en: "Can you ship a replacement lot by the end of next week?", ko: "다음 주 말까지 교체 로트를 보내주실 수 있나요?", key: "Can you ship" },
      { en: "I apologize for the inconvenience this has caused.", ko: "불편을 끼쳐 드려 죄송합니다.", key: "I apologize for the inconvenience" },
      { en: "We will send you a written report within five business days.", ko: "영업일 기준 5일 이내에 서면 보고서를 보내드리겠습니다.", key: "within five business days" }
    ]
  },
  {
    id: "market", icon: "🌱", title: "시장·규제·지속가능성",
    sentences: [
      { en: "Many brand owners are moving toward mono-material packaging for better recyclability.", ko: "많은 브랜드사들이 재활용성을 높이려고 단일 소재 포장으로 옮겨가고 있어요.", key: "are moving toward" },
      { en: "Does this grade comply with FDA and EU food contact regulations?", ko: "이 그레이드는 FDA와 EU 식품 접촉 규정을 준수하나요?", key: "comply with" },
      { en: "What percentage of recycled content are you aiming for?", ko: "재활용 원료 함량은 몇 퍼센트를 목표로 하고 있나요?", key: "What percentage of recycled content" },
      { en: "The raw material price has been fluctuating a lot recently.", ko: "최근 원료 가격 변동이 매우 큽니다.", key: "has been fluctuating" },
      { en: "Our main competitive advantage is the balance of clarity and sealability.", ko: "저희의 주된 경쟁력은 투명성과 열접착성의 균형입니다.", key: "Our main competitive advantage is" },
      { en: "What are the main trends you see in the film market?", ko: "필름 시장에서 보시는 주요 트렌드는 무엇인가요?", key: "What are the main trends you see in" },
      { en: "We're planning to scale up from the lab to the commercial scale next year.", ko: "내년에 실험실 규모에서 상업 규모로 확대할 계획입니다.", key: "We're planning to scale up" },
      { en: "Could we sign a confidentiality agreement before sharing the details?", ko: "자세한 내용을 공유하기 전에 비밀유지계약을 체결할 수 있을까요?", key: "Could we sign a confidentiality agreement" }
    ]
  }
];
