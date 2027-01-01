{%- assign pubs = site.data.publications.main -%}
{%- assign self_name = site.title | default: "Chaoyi Xu" -%}
{%- assign total_pubs = pubs.size -%}
{%- assign selected_pubs = 0 -%}
{%- capture raw_years -%}{%- for item in pubs -%}{%- if item.year -%}{{ item.year }}||{%- endif -%}{%- endfor -%}{%- endcapture -%}
{%- assign pub_years = raw_years | split: "||" | uniq | sort | reverse -%}
{%- capture raw_topics -%}{%- for item in pubs -%}{%- assign item_sel = item.selected | default: item.highlight -%}{%- if item_sel -%}{%- assign selected_pubs = selected_pubs | plus: 1 -%}{%- endif -%}{%- for tp in item.topics -%}{{ tp }}||{%- endfor -%}{%- endfor -%}{%- endcapture -%}
{%- assign pub_topics = raw_topics | split: "||" | uniq -%}

<section class="content-section" aria-labelledby="publications">
  <div class="section-header">
    <h2 id="publications">Publications</h2>
    <p class="pub-legend">
      <span>* Equal contribution</span>
      <span aria-hidden="true">·</span>
      <span>† Corresponding author</span>
      <span aria-hidden="true">·</span>
      <span class="pub-legend__swatch">Highlighted works</span>
    </p>
  </div>

  <div class="filter-bar" data-pub-filters>
    <div class="filter-row" role="group" aria-label="Filter publications by selection and year">
      <div class="filter-group">
        <button type="button" class="filter-chip is-active" data-pub-scope="all" aria-pressed="true">
          All ({{ total_pubs }})
        </button>
        {%- if selected_pubs > 0 -%}
        <button type="button" class="filter-chip" data-pub-scope="selected" aria-pressed="false">
          Selected ({{ selected_pubs }})
        </button>
        {%- endif -%}
      </div>

      {%- if pub_years.size > 0 -%}
      <div class="filter-divider" aria-hidden="true"></div>
      <div class="filter-group">
        <button type="button" class="filter-chip is-active" data-pub-year="all" aria-pressed="true">
          All Years
        </button>
        {%- for yr in pub_years -%}
          {%- if yr != "" -%}
          <button type="button" class="filter-chip" data-pub-year="{{ yr | escape }}" aria-pressed="false">
            {{ yr }}
          </button>
          {%- endif -%}
        {%- endfor -%}
      </div>
      {%- endif -%}
    </div>

    {%- if pub_topics.size > 0 -%}
    <div class="filter-row" role="group" aria-label="Filter publications by research topic">
      <div class="filter-group">
        <button type="button" class="filter-chip is-active" data-pub-topic="all" aria-pressed="true">
          All Topics
        </button>
        {%- for topic in pub_topics -%}
          {%- if topic != "" -%}
          <button type="button" class="filter-chip" data-pub-topic="{{ topic | escape }}" aria-pressed="false">
            {{ topic }}
          </button>
          {%- endif -%}
        {%- endfor -%}
      </div>
    </div>
    {%- endif -%}

    <div class="filter-status">
      <span class="filter-status__count" data-pub-count aria-live="polite">
        Showing {{ total_pubs }} of {{ total_pubs }} publications
      </span>
      <button type="button" class="filter-status__reset" data-pub-reset hidden>
        Reset filters
      </button>
    </div>
  </div>

  <ol class="entry-list" data-pub-list>
    {%- for link in pubs -%}
    {%- assign is_selected = link.selected | default: link.highlight -%}
    {%- assign pub_slug = link.id | default: forloop.index | append: "" | slugify -%}
    {%- assign title_url = link.pdf -%}
    {%- if title_url == nil or title_url == "" -%}{%- assign title_url = link.page -%}{%- endif -%}
    {%- if title_url == nil or title_url == "" -%}{%- assign title_url = link.code -%}{%- endif -%}
    {%- assign media_type = link.media_type | default: "image" -%}
    {%- assign img_src = "" -%}
    {%- if link.image and link.image != "" -%}
      {%- assign img_src = link.image | remove_first: "./" | relative_url -%}
    {%- endif -%}
    {%- assign mp4_src = "" -%}
    {%- if link.video_mp4 and link.video_mp4 != "" -%}
      {%- assign mp4_src = link.video_mp4 | remove_first: "./" | relative_url -%}
    {%- endif -%}
    {%- assign webm_src = "" -%}
    {%- if link.video_webm and link.video_webm != "" -%}
      {%- assign webm_src = link.video_webm | remove_first: "./" | relative_url -%}
    {%- endif -%}

    <li
      id="pub-{{ pub_slug }}"
      class="entry-card{% if is_selected %} entry-card--highlight{% endif %}"
      data-pub-item
      data-selected="{% if is_selected %}true{% else %}false{% endif %}"
      data-year="{{ link.year | default: '' | escape }}"
      data-topics="{% if link.topics %}{{ link.topics | join: '||' | escape }}{% endif %}">
      <div class="entry-card__grid">
        <div class="entry-card__media">
          {%- if media_type == "video" and (mp4_src != "" or webm_src != "") -%}
          <div
            class="media-frame media-frame--video"
            data-video-lightbox-trigger
            {% if mp4_src != "" %}data-lightbox-video-mp4="{{ mp4_src }}"{% endif %}
            {% if webm_src != "" %}data-lightbox-video-webm="{{ webm_src }}"{% endif %}
            {% if img_src != "" %}data-lightbox-poster="{{ img_src }}"{% endif %}
            data-lightbox-caption="{{ link.title | escape }}"
            data-lightbox-meta="{{ link.conference_short | default: '' | escape }}"
            {% if link.video_url and link.video_url != "" %}data-lightbox-external-url="{{ link.video_url | escape }}"{% endif %}>
            <video
              class="media-frame__media"
              muted
              loop
              playsinline
              webkit-playsinline="true"
              preload="none"
              {% if img_src != "" %}data-poster="{{ img_src }}"{% endif %}
              width="{{ link.width | default: 800 }}"
              height="{{ link.height | default: 500 }}"
              data-autoplay-video
              aria-label="Demonstration video for {{ link.title | escape }}">
              {%- if mp4_src != "" -%}
              <source data-src="{{ mp4_src }}" type="video/mp4">
              {%- endif -%}
              {%- if webm_src != "" -%}
              <source data-src="{{ webm_src }}" type="video/webm">
              {%- endif -%}
            </video>
            <button
              type="button"
              class="media-expand-btn"
              data-video-expand
              aria-label="Expand demonstration video for {{ link.title | escape }}"
              title="Expand video with playback controls">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                <polyline points="15 3 21 3 21 9"></polyline>
                <polyline points="9 21 3 21 3 15"></polyline>
                <line x1="21" y1="3" x2="14" y2="10"></line>
                <line x1="3" y1="21" x2="10" y2="14"></line>
              </svg>
            </button>
            <button
              type="button"
              class="media-play-toggle"
              data-video-toggle
              aria-label="Pause video for {{ link.title | escape }}"
              aria-pressed="false"
              title="Pause / Play animation">
              <svg class="icon-svg icon-svg--pause" viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true" focusable="false">
                <rect x="6" y="4" width="4" height="16" rx="1"></rect>
                <rect x="14" y="4" width="4" height="16" rx="1"></rect>
              </svg>
              <svg class="icon-svg icon-svg--play" viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true" focusable="false">
                <polygon points="6 4 20 12 6 20 6 4"></polygon>
              </svg>
            </button>
            {%- if link.conference_short and link.conference_short != "" -%}
            <span class="venue-badge">{{ link.conference_short }}</span>
            {%- endif -%}
          </div>
          {%- elsif img_src != "" -%}
          <div class="media-frame">
            <button
              type="button"
              class="media-frame__zoom"
              data-lightbox-src="{{ img_src }}"
              data-lightbox-caption="{{ link.title | escape }}"
              data-lightbox-meta="{{ link.conference_short | default: '' | escape }}"
              aria-label="Enlarge figure for {{ link.title | escape }}">
              <img
                class="media-frame__media"
                src="{{ img_src }}"
                alt="Overview figure for {{ link.title | escape }}"
                width="{{ link.width | default: 800 }}"
                height="{{ link.height | default: 500 }}"
                loading="lazy"
                decoding="async">
              <span class="media-frame__zoom-hint" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="11" cy="11" r="7"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                  <line x1="11" y1="8" x2="11" y2="14"></line>
                  <line x1="8" y1="11" x2="14" y2="11"></line>
                </svg>
              </span>
            </button>
            {%- if link.conference_short and link.conference_short != "" -%}
            <span class="venue-badge">{{ link.conference_short }}</span>
            {%- endif -%}
          </div>
          {%- endif -%}
        </div>

        <div class="entry-card__body">
          <h3 class="entry-card__title">
            {%- if title_url and title_url != "" -%}
            <a href="{{ title_url }}" target="_blank" rel="noopener noreferrer">{{ link.title }}</a>
            {%- else -%}
            <span>{{ link.title }}</span>
            {%- endif -%}
          </h3>

          {%- if link.authors and link.authors != "" -%}
          <p class="entry-card__authors">
            {%- assign clean_authors = link.authors | remove: "<strong>" | remove: "</strong>" | replace: "; ", ", " -%}
            {%- assign author_items = clean_authors | split: ", " -%}
            {%- for person in author_items -%}
              {%- if person contains self_name -%}
                <strong class="author-self">{{ person }}</strong>
              {%- else -%}
                {{ person }}
              {%- endif -%}
              {%- unless forloop.last -%}, {% endunless -%}
            {%- endfor -%}
          </p>
          {%- endif -%}

          <div class="entry-links">
            {%- if link.pdf and link.pdf != "" -%}
            <a href="{{ link.pdf }}" class="pill-btn" target="_blank" rel="noopener noreferrer">PDF</a>
            {%- endif -%}

            {%- if link.page and link.page != "" -%}
            <a href="{{ link.page }}" class="pill-btn" target="_blank" rel="noopener noreferrer">Project Page</a>
            {%- endif -%}

            {%- if link.code and link.code != "" -%}
            <a href="{{ link.code }}" class="pill-btn" target="_blank" rel="noopener noreferrer">Code</a>
            {%- endif -%}

            {%- if link.video_url and link.video_url != "" -%}
            <a href="{{ link.video_url }}" class="pill-btn pill-btn--video" target="_blank" rel="noopener noreferrer">
              <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true" focusable="false">
                <polygon points="6 4 20 12 6 20 6 4"></polygon>
              </svg>
              Video
            </a>
            {%- endif -%}

            {%- if link.hf_models and link.hf_models != "" -%}
            <a href="{{ link.hf_models }}" class="pill-btn pill-btn--hf" target="_blank" rel="noopener noreferrer" title="Model checkpoints on Hugging Face">
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                <line x1="12" y1="22.08" x2="12" y2="12"></line>
              </svg>
              {{ link.hf_models_label | default: "Models" }}
            </a>
            {%- endif -%}

            {%- if link.hf_dataset and link.hf_dataset != "" -%}
            <a href="{{ link.hf_dataset }}" class="pill-btn pill-btn--hf" target="_blank" rel="noopener noreferrer" title="Dataset on Hugging Face">
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                <ellipse cx="12" cy="5" rx="9" ry="3"></ellipse>
                <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path>
                <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>
              </svg>
              {{ link.hf_dataset_label | default: "Dataset" }}
            </a>
            {%- endif -%}

            {%- if link.bibtex and link.bibtex != "" -%}
            <button
              type="button"
              class="pill-btn pill-btn--bibtex"
              data-bibtex-toggle="bib-{{ pub_slug }}"
              aria-expanded="false"
              aria-controls="bib-{{ pub_slug }}">
              BibTeX
            </button>
            {%- endif -%}

            {%- if link.related_project and link.related_project != "" -%}
            {%- assign rel_proj_slug = link.related_project | append: "" | slugify -%}
            <a href="#proj-{{ rel_proj_slug }}" class="pill-btn pill-btn--internal" data-jump-target="proj-{{ rel_proj_slug }}">
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <polyline points="19 12 12 19 5 12"></polyline>
              </svg>
              Hardware Demo
            </a>
            {%- endif -%}

            {%- assign repo_slug = "" -%}
            {%- assign repo_href = "" -%}
            {%- if link.github_repo and link.github_repo != "" -%}
              {%- assign repo_slug = link.github_repo | remove: "https://github.com/" | remove: "http://github.com/" | split: "?" | first -%}
              {%- assign repo_parts = repo_slug | split: "/" -%}
              {%- if repo_parts.size >= 2 -%}
                {%- assign repo_slug = repo_parts[0] | append: "/" | append: repo_parts[1] -%}
                {%- assign repo_href = "https://github.com/" | append: repo_slug -%}
              {%- else -%}
                {%- assign repo_slug = "" -%}
              {%- endif -%}
            {%- elsif link.code and link.code contains "github.com/" -%}
              {%- assign repo_slug = link.code | remove: "https://github.com/" | remove: "http://github.com/" | split: "?" | first -%}
              {%- assign repo_parts = repo_slug | split: "/" -%}
              {%- if repo_parts.size >= 2 -%}
                {%- assign repo_slug = repo_parts[0] | append: "/" | append: repo_parts[1] -%}
                {%- assign repo_href = link.code -%}
              {%- else -%}
                {%- assign repo_slug = "" -%}
              {%- endif -%}
            {%- endif -%}

            {%- if repo_slug != "" -%}
            <a
              class="github-stars-link"
              href="{{ repo_href }}"
              target="_blank"
              rel="noopener noreferrer"
              data-stars-badge
              aria-label="GitHub stars for {{ repo_slug | escape }}">
              <img
                src="https://img.shields.io/github/stars/{{ repo_slug }}?style=social"
                alt="GitHub stars for {{ repo_slug | escape }}"
                width="88"
                height="20"
                loading="lazy"
                decoding="async"
                data-stars-img>
            </a>
            {%- endif -%}
          </div>

          {%- assign venue_text = "" -%}
          {%- assign award_text = "" -%}
          {%- if link.award and link.award != "" -%}
            {%- if link.award.first -%}
              {%- assign award_text = link.award | join: " · " | strip -%}
            {%- else -%}
              {%- assign award_text = link.award | strip -%}
            {%- endif -%}
          {%- endif -%}
          {%- assign conf_short = link.conference_short | default: "" | strip -%}
          {%- if award_text != "" -%}
            {%- if conf_short != "" -%}
              {%- if award_text contains conf_short -%}
                {%- assign venue_text = award_text -%}
              {%- else -%}
                {%- assign venue_text = conf_short | append: " · " | append: award_text -%}
              {%- endif -%}
            {%- else -%}
              {%- assign venue_text = award_text -%}
            {%- endif -%}
          {%- elsif conf_short != "" -%}
            {%- assign venue_text = conf_short -%}
          {%- endif -%}
          {%- if venue_text != "" -%}
          <p class="pub-venue-note">{{ venue_text }}</p>
          {%- endif -%}
        </div>
      </div>

      {%- if link.tldr and link.tldr != "" -%}
      <p class="entry-card__tldr"><span class="entry-card__tldr-label">TL;DR</span> <span>{{ link.tldr }}</span></p>
      {%- endif -%}

      {%- if link.bibtex and link.bibtex != "" -%}
      <div class="bibtex-panel" id="bib-{{ pub_slug }}" hidden>
        <div class="bibtex-panel__header">
          <span class="bibtex-panel__title">BibTeX Citation</span>
          <button
            type="button"
            class="pill-btn pill-btn--copy"
            data-copy-target="bib-code-{{ pub_slug }}"
            aria-label="Copy BibTeX for {{ link.title | escape }}">
            <svg class="icon-svg icon-svg--copy" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
            <svg class="icon-svg icon-svg--check" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
            <span data-copy-label>Copy</span>
          </button>
        </div>
        <pre class="bibtex-panel__code"><code id="bib-code-{{ pub_slug }}">{{ link.bibtex | strip | escape }}</code></pre>
      </div>
      {%- endif -%}
    </li>
    {%- endfor -%}
  </ol>

  <div class="empty-state" data-pub-empty hidden>
    <p>No publications match the current filter combination.</p>
    <button type="button" class="pill-btn" data-pub-reset>Show all publications</button>
  </div>
</section>
