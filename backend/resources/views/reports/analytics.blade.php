@include('reports._styles')
@php $o = $overview; $s = $o['summary']; @endphp
<div class="cover">
  <div class="eyebrow">AI HORIZON 2026 · EASTERN PROVINCE AI SYMPOSIUM &amp; INNOVATION COMPETITION</div>
  <h1>{{ $title }}</h1>
  <div>Digital Ambition 2027 – Public Consultation &amp; Feedback</div>
  <div class="small" style="color:#c9d6e8;margin-top:2mm">Provincial Ministry of Education, Eastern Province · Generated {{ $generated->format('j F Y, H:i') }} · {{ $filterText }}</div>
</div>

<h2>Summary</h2>
<table width="100%" style="border-collapse:separate;border-spacing:2mm">
<tr>
  <td class="kpi" width="25%"><div class="kv">{{ $s['total_submissions'] }}</div><div class="kl">Total submissions ({{ $s['via_tablet'] ?? 0 }} tablet · {{ $s['via_qr'] ?? 0 }} QR)</div></td>
  <td class="kpi" width="25%"><div class="kv">{{ $s['public'] }} / {{ $s['government'] }}</div><div class="kl">Public / Government participants</div></td>
  <td class="kpi" width="25%"><div class="kv">{{ $s['average_overall_rating'] ?? '–' }}<span class="small"> / 5</span></div><div class="kl">Average overall rating (n = {{ $s['rated_count'] }})</div></td>
  <td class="kpi" width="25%"><div class="kv">{{ $s['supporters_pct'] !== null ? $s['supporters_pct'].'%' : '–' }}</div><div class="kl">Support the plan ({{ $s['supporters'] }} of {{ $s['support_answered'] }})</div></td>
</tr>
<tr>
  <td class="kpi"><div class="kv">{{ $s['institutions'] }}</div><div class="kl">Government institutions represented</div></td>
  <td class="kpi"><div class="kv">{{ $s['minors'] }}</div><div class="kl">Participants under 18 (guardian consent)</div></td>
  <td class="kpi" colspan="2"><div class="kl">All statistics are calculated from submitted records at the time of generation. Differences between groups describe this sample only and do not show cause and effect.</div></td>
</tr>
</table>

@if($type !== 'written')
<h2>Participant profile</h2>
<h3>Participant category</h3>
@include('reports._bars', ['dist' => $o['category'], 'color' => ''])
<h3>Preferred language</h3>
@include('reports._bars', ['dist' => $o['language'], 'color' => 'teal'])
<h3>Age distribution</h3>
@include('reports._bars', ['dist' => $o['age'], 'color' => 'teal'])

<h2>Overall evaluation</h2>
<h3>Overall rating of the plan (1 = very poor, 5 = excellent) · average {{ $o['overall_rating']['average'] ?? '–' }}</h3>
@include('reports._bars', ['dist' => $o['overall_rating'], 'color' => 'gold'])
<h3>Support for implementing Digital Ambition 2027</h3>
@include('reports._bars', ['dist' => $o['support'], 'color' => ''])
<h3>Are the goals realistic and achievable?</h3>
@include('reports._bars', ['dist' => $o['goals_realistic'], 'color' => 'teal'])
<h3>Average ratings</h3>
<table class="data">
  <tr><th>Question</th><th width="22mm">Average (1–5)</th><th width="14mm">n</th></tr>
  @foreach($o['ratings'] + ['overall_rating' => $o['overall_rating']] as $r)
  <tr><td>{{ $r['question'] }}</td><td>{{ $r['average'] ?? '–' }}</td><td>{{ $r['n'] }}</td></tr>
  @endforeach
</table>

<pagebreak />
<h2>Major challenges</h2>
@include('reports._bars', ['dist' => $o['challenges'], 'color' => '', 'multi' => true])
<h2>Most important digital initiatives</h2>
@include('reports._bars', ['dist' => $o['initiatives'], 'color' => 'teal', 'multi' => true])
<h2>AI acceptance</h2>
@include('reports._bars', ['dist' => $o['ai_comfort'], 'color' => 'gold'])
<h2>AI concerns to address first</h2>
@include('reports._bars', ['dist' => $o['ai_concerns'], 'color' => '', 'multi' => true])
@endif

@if(!empty($compare))
<pagebreak />
<h2>{{ $compare['dimension'] === 'age' ? 'Comparison by age group' : 'Public and government participants compared' }}</h2>
<div class="note">Groups with fewer than {{ $compare['small_sample_threshold'] }} responses are marked ⚠ and should not be generalised. Differences show association within this sample, not cause.</div>
<table class="data" style="margin-top:2mm">
  <tr><th>Group</th><th>n</th><th>Avg overall</th><th>Support %</th><th>AI hesitant %</th><th>Top challenges</th><th>Top AI concerns</th></tr>
  @foreach($compare['groups'] as $g)
  <tr>
    <td>{{ $g['label'] }}</td>
    <td>{{ $g['n'] }}@if($g['n'] > 0 && $g['n'] < $compare['small_sample_threshold']) ⚠@endif</td>
    <td>{{ $g['average_overall_rating'] ?? '–' }}</td>
    <td>{{ $g['supporters_pct'] !== null ? $g['supporters_pct'].'%' : '–' }}</td>
    <td>{{ $g['ai_hesitant_pct'] !== null ? $g['ai_hesitant_pct'].'%' : '–' }}</td>
    <td class="small">@foreach(array_slice($g['top_challenges'], 0, 3) as $c){{ $c['label'] }} ({{ $c['pct'] }}%)<br>@endforeach</td>
    <td class="small">@foreach(array_slice($g['top_ai_concerns'], 0, 3) as $c){{ $c['label'] }} ({{ $c['pct'] }}%)<br>@endforeach</td>
  </tr>
  @endforeach
</table>
<p class="meta">"AI hesitant" = chose "I have concerns about privacy and accuracy" or "I prefer not to use AI in government services".</p>
@endif

@if(!empty($offices))
<pagebreak />
<h2>Government institutions represented</h2>
<div class="note">Internal document. Office-level results must not be published or ranked publicly without authorisation.</div>
<table class="data" style="margin-top:2mm">
  <tr><th>Institution</th><th width="22mm">Participants</th><th width="24mm">Avg overall</th><th width="22mm">Support %</th></tr>
  @foreach($officeCompare['groups'] as $g)
  <tr><td>{{ $g['label'] }}</td><td>{{ $g['n'] }}@if($g['n'] < $officeCompare['small_sample_threshold']) ⚠@endif</td><td>{{ $g['average_overall_rating'] ?? '–' }}</td><td>{{ $g['supporters_pct'] !== null ? $g['supporters_pct'].'%' : '–' }}</td></tr>
  @endforeach
</table>
@if(count($offices) > count($officeCompare['groups']))
<p class="meta">Showing the {{ count($officeCompare['groups']) }} institutions with most participants out of {{ count($offices) }}.</p>
@endif
@endif

@if(!empty($recommendations) && count($recommendations))
<pagebreak />
<h2>Key recommendations (most recent, verbatim)</h2>
<p class="meta">Original wording as written by participants, in their own language. Participant names are not shown.</p>
@foreach($recommendations as $r)
  <div class="quote">{{ $r->answer_text }}<div class="meta">{{ $r->reference_number }} · {{ \App\Support\Catalog::label(\App\Support\Catalog::CATEGORIES, $r->participant_category) }} · {{ \App\Support\Catalog::label(\App\Support\Catalog::AGE_CATEGORIES, $r->age_category) }}</div></div>
@endforeach
@endif

@if($type === 'written')
<h2>Recurring themes</h2>
<div class="note">{{ $themes['note'] }} {{ $themes['unthemed'] }} of {{ $themes['total'] }} responses matched no theme.</div>
<table class="data" style="margin-top:2mm">
  <tr><th>Theme</th><th width="25mm">Responses</th></tr>
  @forelse($themes['themes'] as $t)<tr><td>{{ $t['label'] }}</td><td>{{ $t['count'] }}</td></tr>@empty<tr><td colspan="2">No written responses yet.</td></tr>@endforelse
</table>
@if(count($themes['repeated']))
<h3>Frequently repeated suggestions</h3>
<table class="data"><tr><th>Example (verbatim)</th><th width="25mm">Similar responses</th></tr>
@foreach(array_slice($themes['repeated'], 0, 10) as $rep)<tr><td>{{ $rep['example'] }}</td><td>{{ $rep['count'] }}</td></tr>@endforeach
</table>
@endif
@foreach($writtenLabels as $key => $label)
  @if(isset($writtenGroups[$key]))
  <pagebreak />
  <h2>{{ $label }} ({{ count($writtenGroups[$key]) }})</h2>
  <p class="meta">{{ $writtenGroups[$key]->first()->question_text_snapshot }}</p>
  @foreach($writtenGroups[$key] as $r)
    <div class="quote">{!! nl2br(e($r->answer_text)) !!}<div class="meta">{{ $r->reference_number }} · {{ \App\Support\Catalog::label(\App\Support\Catalog::CATEGORIES, $r->participant_category) }}@if($r->government_office) · {{ $r->government_office }}@endif · {{ \App\Support\Catalog::label(\App\Support\Catalog::AGE_CATEGORIES, $r->age_category) }} · {{ \App\Support\Catalog::label(\App\Support\Catalog::LANGUAGES, $r->preferred_language) }}</div></div>
  @endforeach
  @endif
@endforeach
@endif
