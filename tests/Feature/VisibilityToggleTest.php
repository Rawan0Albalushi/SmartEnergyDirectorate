<?php

namespace Tests\Feature;

use App\Enums\ProjectStatus;
use App\Enums\StaffRoster;
use App\Models\Achievement;
use App\Models\Department;
use App\Models\Indicator;
use App\Models\Project;
use App\Models\Sector;
use App\Models\StaffMember;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class VisibilityToggleTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_change_visibility(): void
    {
        $project = $this->project(true);

        $this->patch(route('admin.projects.visibility.update', [
            'locale' => 'ar',
            'project' => $project,
        ]), [
            'is_published' => 0,
        ])->assertRedirect(route('login'));

        $this->assertTrue($project->refresh()->is_published);
    }

    public function test_an_editor_can_change_visitor_visibility_from_each_table(): void
    {
        $editor = User::factory()->create();
        $project = $this->project(true);
        $achievement = $this->achievement(false);
        $indicator = $this->indicator(true);
        $member = $this->member(false);

        $this->actingAs($editor)
            ->from(route('admin.projects.index', ['locale' => 'ar']))
            ->patch(route('admin.projects.visibility.update', [
                'locale' => 'ar',
                'project' => $project,
            ]), ['is_published' => 0])
            ->assertRedirect(route('admin.projects.index', ['locale' => 'ar']));

        $this->actingAs($editor)
            ->patch(route('admin.achievements.visibility.update', [
                'locale' => 'ar',
                'achievement' => $achievement,
            ]), ['is_published' => 1])
            ->assertRedirect();

        $this->actingAs($editor)
            ->patch(route('admin.indicators.visibility.update', [
                'locale' => 'ar',
                'indicator' => $indicator,
            ]), ['is_published' => 0])
            ->assertRedirect();

        $this->actingAs($editor)
            ->patch(route('admin.staff.visibility.update', [
                'locale' => 'ar',
                'staffMember' => $member,
            ]), ['is_published' => 1])
            ->assertRedirect();

        $this->assertFalse($project->refresh()->is_published);
        $this->assertSame('Solar plant', $project->title_en);
        $this->assertTrue($achievement->refresh()->is_published);
        $this->assertFalse($indicator->refresh()->is_published);
        $this->assertTrue($member->refresh()->is_published);
    }

    public function test_visibility_requires_a_boolean(): void
    {
        $editor = User::factory()->create();
        $project = $this->project(true);

        $this->actingAs($editor)
            ->patch(route('admin.projects.visibility.update', [
                'locale' => 'ar',
                'project' => $project,
            ]), ['is_published' => 'later'])
            ->assertSessionHasErrors('is_published');

        $this->assertTrue($project->refresh()->is_published);
    }

    private function sector(): Sector
    {
        return Sector::query()->create([
            'slug' => 'renewable',
            'name_ar' => 'الطاقة المتجددة',
            'name_en' => 'Renewable energy',
            'summary_ar' => 'ملخص',
            'summary_en' => 'Summary',
        ]);
    }

    private function project(bool $published): Project
    {
        return Project::query()->create([
            'sector_id' => $this->sector()->id,
            'slug' => 'solar-plant',
            'title_ar' => 'محطة شمسية',
            'title_en' => 'Solar plant',
            'summary_ar' => 'ملخص',
            'summary_en' => 'Summary',
            'status' => ProjectStatus::Ongoing,
            'year' => 2026,
            'is_published' => $published,
        ]);
    }

    private function achievement(bool $published): Achievement
    {
        return Achievement::query()->create([
            'sector_id' => Sector::query()->firstOrFail()->id,
            'title_ar' => 'إنجاز',
            'title_en' => 'Achievement',
            'summary_ar' => 'ملخص',
            'summary_en' => 'Summary',
            'year' => 2026,
            'is_published' => $published,
        ]);
    }

    private function indicator(bool $published): Indicator
    {
        return Indicator::query()->create([
            'sector_id' => Sector::query()->firstOrFail()->id,
            'name_ar' => 'القدرة',
            'name_en' => 'Capacity',
            'value' => 12,
            'unit_ar' => 'ميغاواط',
            'unit_en' => 'MW',
            'period_label' => '2026',
            'recorded_on' => '2026-01-01',
            'is_published' => $published,
        ]);
    }

    private function member(bool $published): StaffMember
    {
        $department = Department::query()->create([
            'slug' => 'planning',
            'name_ar' => 'التخطيط',
            'name_en' => 'Planning',
            'summary_ar' => 'ملخص',
            'summary_en' => 'Summary',
            'sort_order' => 1,
        ]);

        return StaffMember::query()->create([
            'department_id' => $department->id,
            'roster' => StaffRoster::Staff,
            'name_ar' => 'ليلى',
            'name_en' => 'Layla',
            'title_ar' => 'مسمى',
            'title_en' => 'Title',
            'is_published' => $published,
            'sort_order' => 1,
        ]);
    }
}
