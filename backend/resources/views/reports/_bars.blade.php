{{-- $dist: ['n'=>..,'items'=>[['label','count','pct']]], $color. Bars use cell backgrounds: mPDF does not draw empty sized divs inside table cells. --}}
@php
  $max = max(1, collect($dist['items'])->max('count'));
  $fill = ['gold' => '#FFA300', 'teal' => '#00B2A9'][$color ?? ''] ?? '#0058A7';
@endphp
@if(($dist['n'] ?? 0) === 0)
  <p class="muted small">No responses yet for this item.</p>
@else
<table width="100%" style="border-collapse:collapse" autosize="1">
  @foreach($dist['items'] as $item)
  @php $w = $item['count'] > 0 ? max(1, round(70 * $item['count'] / $max, 1)) : 0; @endphp
  <tr>
    <td class="bar-label">{{ $item['label'] }}</td>
    <td class="bar-cell">@if($w > 0)<table cellspacing="0" cellpadding="0" style="border-collapse:collapse"><tr><td style="width:{{ $w }}mm;height:3.4mm;background:{{ $fill }}"></td></tr></table>@endif</td>
    <td class="num"><b>{{ $item['count'] }}</b> <span class="muted">({{ $item['pct'] }}%)</span></td>
  </tr>
  @endforeach
</table>
<p class="meta">n = {{ $dist['n'] }} {{ $multi ?? false ? 'respondents · multiple answers allowed, so percentages can total more than 100%' : 'responses' }}</p>
@endif
