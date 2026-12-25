{%- assign experiences = site.data.experience.main | default: site.data.experience -%}

<section class="content-section" aria-labelledby="experience">
  <div class="section-header">
    <h2 id="experience">Experience</h2>
  </div>

  {%- if experiences and experiences.size > 0 -%}
  <ol class="exp-list">
    {%- for exp in experiences -%}
    {%- assign logo_src = "" -%}
    {%- if exp.logo and exp.logo != "" -%}
      {%- assign logo_src = exp.logo | remove_first: "./" | relative_url -%}
    {%- endif -%}
    <li class="exp-item">
      <div class="exp-item__logo">
        {%- if logo_src != "" -%}
          {%- if exp.org_url and exp.org_url != "" -%}
          <a href="{{ exp.org_url }}" target="_blank" rel="noopener noreferrer" aria-label="{{ exp.org | escape }} website">
            <img
              src="{{ logo_src }}"
              alt="{{ exp.org | escape }} logo"
              width="{{ exp.logo_width | default: 200 }}"
              height="{{ exp.logo_height | default: 120 }}"
              loading="lazy"
              decoding="async">
          </a>
          {%- else -%}
          <img
            src="{{ logo_src }}"
            alt="{{ exp.org | escape }} logo"
            width="{{ exp.logo_width | default: 200 }}"
            height="{{ exp.logo_height | default: 120 }}"
            loading="lazy"
            decoding="async">
          {%- endif -%}
        {%- endif -%}
      </div>

      <div class="exp-item__body">
        <div class="exp-item__top">
          <h3 class="exp-item__org">
            {%- if exp.org_url and exp.org_url != "" -%}
            <a href="{{ exp.org_url }}" target="_blank" rel="noopener noreferrer">{{ exp.org }}</a>
            {%- else -%}
            {{ exp.org }}
            {%- endif -%}
          </h3>
          {%- if exp.period and exp.period != "" -%}
          <span class="exp-item__period">{{ exp.period }}</span>
          {%- endif -%}
        </div>

        {%- if exp.topic and exp.topic != "" -%}
        <p class="exp-item__topic">Research topic: <em>{{ exp.topic }}</em></p>
        {%- endif -%}

        {%- if exp.advisors and exp.advisors.size > 0 -%}
        <p class="exp-item__advisors">
          Advised by: {% for adv in exp.advisors -%}
            {%- if adv.url and adv.url != "" -%}
              <a href="{{ adv.url }}" target="_blank" rel="noopener noreferrer">{{ adv.name }}</a>
            {%- else -%}
              {{ adv.name }}
            {%- endif -%}
            {%- unless forloop.last -%}, {% endunless -%}
          {%- endfor -%}
        </p>
        {%- endif -%}
      </div>
    </li>
    {%- endfor -%}
  </ol>
  {%- endif -%}
</section>
