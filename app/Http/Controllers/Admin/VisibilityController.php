<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Achievement;
use App\Models\Indicator;
use App\Models\Project;
use App\Models\StaffMember;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class VisibilityController extends Controller
{
    public function updateProject(string $locale, Request $request, Project $project): RedirectResponse
    {
        return $this->update($request, $project);
    }

    public function updateAchievement(string $locale, Request $request, Achievement $achievement): RedirectResponse
    {
        return $this->update($request, $achievement);
    }

    public function updateIndicator(string $locale, Request $request, Indicator $indicator): RedirectResponse
    {
        return $this->update($request, $indicator);
    }

    public function updateStaff(string $locale, Request $request, StaffMember $staffMember): RedirectResponse
    {
        return $this->update($request, $staffMember);
    }

    private function update(Request $request, Model $record): RedirectResponse
    {
        $request->validate([
            'is_published' => ['required', 'boolean'],
        ]);

        $record->forceFill([
            'is_published' => $request->boolean('is_published'),
        ])->save();

        return back()->with('status', __('Saved.'));
    }
}
