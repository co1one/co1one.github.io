{%- assign projs = site.data.projects.main -%}
{%- assign self_name = site.title | default: "Chaoyi Xu" -%}
{%- assign total_projs = projs.size -%}
{%- assign selected_projs = 0 -%}
{%- capture raw_cats -%}{%- for item in projs -%}{%- assign item_sel = item.selected | default: item.highlight -%}{%- if item_sel -%}{%- assign selected_projs = selected_projs | plus: 1 -%}{%- endif -%}{%- if item.category and item.category != "" -%}{{ item.category }}||{%- endif -%}{%- endfor -%}{%- endcapture -%}
{%- assign proj_categories = raw_cats | split: "||" | uniq -%}

<section class="content-section" aria-labelledby="projects">
  <div class="section-header">
    <h2 id="projects">Projects</h2>
  </div>

  <div class="filter-bar" data-proj-filters>
    <div class="filter-row" role="group" aria-label="Filter projects by selection and category">
      <div class="filter-group">
        <button type="button" class="filter-chip is-active" data-proj-scope="all" aria-pressed="true">
          All ({{ total_projs }})
        </button>
        {%- if selected_projs > 0 -%}
        <button type="button" class="filter-chip" data-proj-scope="selected" aria-pressed="false">
          Selected ({{ selected_projs }})
        </button>
        {%- endif -%}
      </div>

      {%- if proj_categories.size > 0 -%}
      <div class="filter-divider" aria-hidden="true"></div>
      <div class="filter-group">
        <button type="button" class="filter-chip is-active" data-proj-category="all" aria-pressed="true">
          All Categories
        </button>
        {%- for cat in proj_categories -%}
          {%- if cat != "" -%}
          <button type="button" class="filter-chip" data-proj-category="{{ cat | escape }}" aria-pressed="false">
            {{ cat }}
          </button>
          {%- endif -%}
        {%- endfor -%}
      </div>
      {%- endif -%}
    </div>

    <div class="filter-status">
      <span class="filter-status__count" data-proj-count aria-live="polite">
        Showing {{ total_projs }} of {{ total_projs }} projects
      </span>
      <button type="button" class="filter-status__reset" data-proj-reset hidden>
        Reset filters
      </button>
    </div>
  </div>

  <ol class="entry-list" data-proj-list>
    {%- for link in projs -%}
    {%- assign is_selected = link.selected | default: link.highlight -%}
    {%- assign proj_slug = link.id | default: forloop.index | append: "" | slugify -%}
    {%- assign site_url = link.website | default: link.links.website -%}
    {%- assign code_url = link.code | default: link.links.github -%}
    {%- assign has_extra_links = false -%}
    {%- assign first_extra_url = "" -%}
    {%- if link.extra_links -%}
      {%- for extra in link.extra_links -%}
        {%- if extra.url and extra.url != "" -%}
          {%- assign has_extra_links = true -%}
          {%- if first_extra_url == "" -%}
            {%- if extra.url contains "://" -%}
              {%- assign first_extra_url = extra.url -%}
            {%- else -%}
              {%- assign first_extra_url = extra.url | remove_first: "./" | relative_url -%}
            {%- endif -%}
          {%- endif -%}
        {%- endif -%}
      {%- endfor -%}
    {%- endif -%}
    {%- assign pdf_url = "" -%}
    {%- if link.pdf and link.pdf != "" -%}
      {%- if link.pdf contains "://" -%}
        {%- assign pdf_url = link.pdf -%}
      {%- else -%}
        {%- assign pdf_url = link.pdf | remove_first: "./" | relative_url -%}
      {%- endif -%}
    {%- endif -%}
    {%- assign problem_url = "" -%}
    {%- if link.problem_pdf and link.problem_pdf != "" -%}
      {%- if link.problem_pdf contains "://" -%}
        {%- assign problem_url = link.problem_pdf -%}
      {%- else -%}
        {%- assign problem_url = link.problem_pdf | remove_first: "./" | relative_url -%}
      {%- endif -%}
    {%- endif -%}
    {%- assign patent_url = "" -%}
    {%- if link.patent and link.patent != "" -%}
      {%- if link.patent contains "://" -%}
        {%- assign patent_url = link.patent -%}
      {%- else -%}
        {%- assign patent_url = link.patent | remove_first: "./" | relative_url -%}
      {%- endif -%}
    {%- endif -%}

    {%- assign title_url = pdf_url -%}
    {%- if title_url == "" and site_url and site_url != "" -%}{%- assign title_url = site_url -%}{%- endif -%}
    {%- if title_url == "" and code_url and code_url != "" -%}{%- assign title_url = code_url -%}{%- endif -%}
    {%- if title_url == "" and first_extra_url != "" -%}{%- assign title_url = first_extra_url -%}{%- endif -%}
    {%- if title_url == "" and link.video_url and link.video_url != "" -%}{%- assign title_url = link.video_url -%}{%- endif -%}
    {%- if title_url == "" and problem_url != "" -%}{%- assign title_url = problem_url -%}{%- endif -%}
    {%- if title_url == "" and patent_url != "" -%}{%- assign title_url = patent_url -%}{%- endif -%}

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
    {%- assign display_year = link.time | default: link.year -%}

    <li
      id="proj-{{ proj_slug }}"
      class="entry-card{% if is_selected %} entry-card--highlight{% endif %}"
      data-proj-item
      data-selected="{% if is_selected %}true{% else %}false{% endif %}"
      data-category="{{ link.category | default: '' | escape }}">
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
            data-lightbox-meta="{% if link.category %}{{ link.category | escape }}{% if display_year %} · {{ display_year }}{% endif %}{% elsif display_year %}{{ display_year }}{% endif %}"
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
              height="{{ link.height | default: 450 }}"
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
            {%- if display_year and display_year != "" -%}
            <span class="venue-badge">{{ display_year }}</span>
            {%- endif -%}
          </div>
          {%- elsif img_src != "" -%}
          <div class="media-frame">
            <button
              type="button"
              class="media-frame__zoom"
              data-lightbox-src="{{ img_src }}"
              data-lightbox-caption="{{ link.title | escape }}"
              data-lightbox-meta="{% if link.category %}{{ link.category | escape }}{% if display_year %} · {{ display_year }}{% endif %}{% elsif display_year %}{{ display_year }}{% endif %}"
              aria-label="Enlarge preview for {{ link.title | escape }}">
              <img
                class="media-frame__media"
                src="{{ img_src }}"
                alt="Preview image for {{ link.title | escape }}"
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
            {%- if display_year and display_year != "" -%}
            <span class="venue-badge">{{ display_year }}</span>
            {%- endif -%}
          </div>
          {%- endif -%}
        </div>

        <div class="entry-card__body">
          <h3 class="entry-card__title">
            {%- if title_url != "" -%}
            <a href="{{ title_url }}" target="_blank" rel="noopener noreferrer">{{ link.title }}</a>
            {%- else -%}
            <span>{{ link.title }}</span>
            {%- endif -%}
          </h3>

          {%- if link.category or link.role -%}
          <div class="entry-card__meta">
            {%- if link.category and link.category != "" -%}
            <span class="meta-pill">{{ link.category }}</span>
            {%- endif -%}
            {%- if link.role and link.role != "" -%}
            <span class="meta-pill meta-pill--role">{{ link.role }}</span>
            {%- endif -%}
          </div>
          {%- endif -%}

          {%- if link.authors and link.authors != "" -%}
          <p class="entry-card__authors">
            {%- if link.authors.first -%}
              {%- for author in link.authors -%}
                {%- assign a_name = author.name | default: author | remove: "<strong>" | remove: "</strong>" -%}
                {%- if a_name contains self_name -%}
                  <strong class="author-self">{{ a_name }}</strong>
                {%- else -%}
                  {{ a_name }}
                {%- endif -%}
                {%- unless forloop.last -%}, {% endunless -%}
              {%- endfor -%}
            {%- else -%}
              {%- assign clean_p_authors = link.authors | remove: "<strong>" | remove: "</strong>" -%}
              {%- assign p_author_items = clean_p_authors | split: ", " -%}
              {%- for person in p_author_items -%}
                {%- if person contains self_name -%}
                  <strong class="author-self">{{ person }}</strong>
                {%- else -%}
                  {{ person }}
                {%- endif -%}
                {%- unless forloop.last -%}, {% endunless -%}
              {%- endfor -%}
            {%- endif -%}
          </p>
          {%- endif -%}

          {%- if link.competition and link.competition != "" -%}
          <p class="entry-card__detail"><strong>Competition:</strong> {{ link.competition }}</p>
          {%- endif -%}

          {%- if link.award and link.award != "" -%}
          <p class="entry-card__detail"><strong>Award:</strong> {% if link.award.first %}{{ link.award | join: " · " }}{% else %}{{ link.award }}{% endif %}</p>
          {%- endif -%}

          {%- if link.overview and link.overview != "" -%}
          <p class="entry-card__overview">{{ link.overview }}</p>
          {%- endif -%}

          {%- if link.notes and link.notes != "" -%}
          <div class="entry-card__notes">
            {%- for note in link.notes -%}
              {%- if note != "" -%}
              <span class="note-tag">{{ note | strip_html }}</span>
              {%- endif -%}
            {%- endfor -%}
          </div>
          {%- endif -%}

          {%- if link.video_url or site_url or code_url or has_extra_links or pdf_url != "" or problem_url != "" or patent_url != "" or (link.related_pub and link.related_pub != "") -%}
          <div class="entry-links">
            {%- if link.video_url and link.video_url != "" -%}
            <a href="{{ link.video_url }}" class="pill-btn pill-btn--video" target="_blank" rel="noopener noreferrer">
              <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true" focusable="false">
                <polygon points="6 4 20 12 6 20 6 4"></polygon>
              </svg>
              Video
            </a>
            {%- endif -%}

            {%- if site_url and site_url != "" -%}
            <a href="{{ site_url }}" class="pill-btn" target="_blank" rel="noopener noreferrer">Website</a>
            {%- endif -%}

            {%- if code_url and code_url != "" -%}
            <a href="{{ code_url }}" class="pill-btn" target="_blank" rel="noopener noreferrer">{{ link.code_label | default: "Code" }}</a>
            {%- endif -%}

            {%- if has_extra_links -%}
              {%- for extra in link.extra_links -%}
                {%- if extra.url and extra.url != "" -%}
                  {%- if extra.url contains "://" -%}
                    {%- assign extra_href = extra.url -%}
                  {%- else -%}
                    {%- assign extra_href = extra.url | remove_first: "./" | relative_url -%}
                  {%- endif -%}
            <a href="{{ extra_href }}" class="pill-btn" target="_blank" rel="noopener noreferrer">{{ extra.label | default: "Link" }}</a>
                {%- endif -%}
              {%- endfor -%}
            {%- endif -%}

            {%- if pdf_url != "" -%}
            <a href="{{ pdf_url }}" class="pill-btn" target="_blank" rel="noopener noreferrer">Document</a>
            {%- endif -%}

            {%- if problem_url != "" -%}
            <a href="{{ problem_url }}" class="pill-btn" target="_blank" rel="noopener noreferrer">Problem Statement</a>
            {%- endif -%}

            {%- if patent_url != "" -%}
            <a href="{{ patent_url }}" class="pill-btn" target="_blank" rel="noopener noreferrer">Patent</a>
            {%- endif -%}

            {%- if link.related_pub and link.related_pub != "" -%}
            {%- assign rel_pub_slug = link.related_pub | append: "" | slugify -%}
            <a href="#pub-{{ rel_pub_slug }}" class="pill-btn pill-btn--internal" data-jump-target="pub-{{ rel_pub_slug }}">
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                <line x1="12" y1="19" x2="12" y2="5"></line>
                <polyline points="5 12 12 5 19 12"></polyline>
              </svg>
              Related Paper
            </a>
            {%- endif -%}
          </div>
          {%- endif -%}
        </div>
      </div>
    </li>
    {%- endfor -%}
  </ol>

  <div class="empty-state" data-proj-empty hidden>
    <p>No projects match the current filter combination.</p>
    <button type="button" class="pill-btn" data-proj-reset>Show all projects</button>
  </div>
</section>
