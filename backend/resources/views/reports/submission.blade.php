@include('reports._styles')
<div class="cover">
  <div class="eyebrow">AI HORIZON 2026 · DIGITAL AMBITION 2027</div>
  <h1>Feedback {{ $s->reference_number }}</h1>
  <div class="small" style="color:#c9d6e8">Confidential participant record · Generated {{ $generated->format('j F Y, H:i') }}</div>
</div>
<h2>Participant information</h2>
<table class="data">
  <tr><td width="55mm" class="muted">Full name</td><td style="font-size:10.5pt">{{ $s->full_name }}</td></tr>
  <tr><td class="muted">Participant category</td><td>{{ \App\Support\Catalog::label(\App\Support\Catalog::CATEGORIES, $s->participant_category) }}</td></tr>
  <tr><td class="muted">Government office</td><td>{{ $s->government_office ?? '—' }}</td></tr>
  <tr><td class="muted">Age category</td><td>{{ \App\Support\Catalog::label(\App\Support\Catalog::AGE_CATEGORIES, $s->age_category) }}{{ $s->is_minor ? ' (under 18 – guardian consent recorded)' : '' }}</td></tr>
  <tr><td class="muted">Preferred language</td><td>{{ \App\Support\Catalog::label(\App\Support\Catalog::LANGUAGES, $s->preferred_language) }}</td></tr>
  <tr><td class="muted">Collected via</td><td>{{ $s->channel === 'qr' ? 'QR code (participant\'s own phone)' : 'Event tablet'.($s->tablet ? ' '.$s->tablet->device_code.' – '.$s->tablet->device_name : '') }}</td></tr>
  <tr><td class="muted">Submitted</td><td>{{ $s->submitted_at->format('j F Y, H:i:s') }}</td></tr>
  <tr><td class="muted">Questionnaire version</td><td>{{ $s->version?->version_number }}</td></tr>
  <tr><td class="muted">Consent</td><td>@foreach($s->consents as $c){{ ucfirst($c->consent_type) }} consent given (text version {{ $c->consent_text_version }})<br>@endforeach</td></tr>
</table>
<h2>Questionnaire responses</h2>
<table class="data">
  <tr><th width="8mm">#</th><th width="75mm">Question (as shown at submission)</th><th>Answer</th></tr>
  @foreach($s->answers as $i => $a)
  <tr>
    <td>{{ $i + 1 }}</td>
    <td>{{ $a->question_text_snapshot }}</td>
    <td>@if($a->answer_display_snapshot === null)<span class="muted">No answer</span>@else{!! nl2br(e($a->answer_type === 'rating' ? $a->answer_numeric.' / 5 – '.$a->answer_display_snapshot : $a->answer_display_snapshot)) !!}@endif</td>
  </tr>
  @endforeach
</table>
